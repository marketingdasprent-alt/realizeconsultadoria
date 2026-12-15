import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Headset, Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { getLogoBase64, getLogoHeaderHtml } from '@/lib/logo-utils';
import { openPrintPreview } from '@/lib/print-preview';
import type { SupportTicket } from '@/hooks/useAdminTickets';
import { useSupportPeople } from '@/modules/support/hooks/useSupportPeople';
import {
  SUPPORT_KEYS,
  useCurrentUserId,
  useMyIdentityIds,
  useReplyMarks,
  useSupportRealtime,
} from '../../hooks/useSupportConversation';
import {
  deskSummary,
  filterTickets,
  isDone,
  ticketActivity,
  ticketPrintHtml,
  workloadByAssignee,
  type QueueFilter,
} from '../../lib/supportTickets';
import { supportAdminService } from '../../services/supportAdminService';
import { SupportFilters } from './SupportFilters';
import { SupportSidebar } from './SupportSidebar';
import { QUEUES, type MainQueue } from './supportQueues';
import { SupportTicketDetail } from './SupportTicketDetail';
import { SupportTicketList } from './SupportTicketList';

interface SupportDeskProps {
  /** Só os tickets que esta pessoa pode tratar. */
  tickets: SupportTicket[];
  isLoading: boolean;
  refetch: () => unknown;
  updateTicketStatus: (ticketId: string, status: string) => Promise<void>;
  /** Departamentos para o filtro (o filtro só aparece com mais de um). */
  departments: { id: string; name: string }[];
  /** Cabeçalho da página, com o resumo ("X à espera · Y sem responsável · Z por resolver"). */
  renderHeader: (summary: string) => React.ReactNode;
  className?: string;
}

/**
 * Fila de suporte (admin e equipas no Workspace): filas e equipa à esquerda, os tickets no meio
 * (à espera de resposta primeiro) e o ticket aberto com a conversa à direita, cada um com o seu
 * responsável. Atualiza sozinha (tempo real).
 */
export const SupportDesk: React.FC<SupportDeskProps> = ({
  tickets,
  isLoading,
  refetch,
  updateTicketStatus,
  departments,
  renderHeader,
  className,
}) => {
  const qc = useQueryClient();
  const marks = useReplyMarks();
  const [params, setParams] = useSearchParams();
  const me = useCurrentUserId();
  const myIds = useMyIdentityIds();
  // null = ainda sem escolha: abre em "Meus" (ou em "Sem responsável" se não houver nenhum meu).
  // Com ?q= (tickets de um cliente) mostra todos, sem fila destacada.
  const [chosenQueue, setChosenQueue] = useState<QueueFilter | null>(() =>
    params.get('q') ? 'all' : null
  );
  const [personId, setPersonId] = useState<string | null>(null);
  // ?q= (ex.: vindo de Admin → Realize Mail, os tickets de um cliente)
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const [priority, setPriority] = useState('all');
  const [departmentId, setDepartmentId] = useState('all');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => void refetch(), [refetch]);
  useSupportRealtime(refresh);

  const repliesByTicket = useMemo(() => {
    const map = new Map<string, typeof marks>();
    for (const mark of marks) map.set(mark.ticket_id, [...(map.get(mark.ticket_id) ?? []), mark]);
    return map;
  }, [marks]);
  const activityOf = useCallback(
    (ticket: SupportTicket) => ticketActivity(ticket, repliesByTicket.get(ticket.id) ?? []),
    [repliesByTicket]
  );

  const filters = { search, priority, departmentId, userIds: myIds };
  const hasMine = useMemo(
    () =>
      tickets.some(
        t => !!t.assignee_user_id && myIds.includes(t.assignee_user_id) && !isDone(t.status)
      ),
    [tickets, myIds]
  );
  const workload = useMemo(() => workloadByAssignee(tickets), [tickets]);
  // Filtro por pessoa só vale enquanto essa pessoa tiver tickets em curso (senão ficava uma lista vazia presa).
  const activePerson =
    personId && workload.some(item => item.userId === personId) ? personId : null;
  const defaultQueue: QueueFilter = hasMine ? 'meus' : 'unassigned';
  // A fila inicial fixa-se quando a lista e a sessão já carregaram: depois não salta sozinha
  // (por exemplo quando se passa o último ticket "meu" a outra pessoa).
  const [pinnedQueue, setPinnedQueue] = useState<QueueFilter | null>(null);
  const ready = !isLoading && myIds.length > 0;
  useEffect(() => {
    if (ready && pinnedQueue === null) setPinnedQueue(defaultQueue);
  }, [ready, pinnedQueue, defaultQueue]);
  const queue: QueueFilter = activePerson ? 'active' : (chosenQueue ?? pinnedQueue ?? defaultQueue);
  const { search: q, priority: p, departmentId: d } = filters;
  const visible = useMemo(
    () => filterTickets(tickets, { ...filters, queue, assigneeId: activePerson }, activityOf),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tickets, q, p, d, myIds, queue, activePerson, activityOf]
  );
  const counts = useMemo(() => {
    const result = { meus: 0, unassigned: 0, assigned: 0, done: 0 } as Record<MainQueue, number>;
    for (const item of QUEUES) {
      result[item.key] = filterTickets(tickets, { ...filters, queue: item.key }, activityOf).length;
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets, q, p, d, myIds, activityOf]);
  const summary = useMemo(() => deskSummary(tickets, activityOf), [tickets, activityOf]);
  // Nome e foto de todos os responsáveis (também dos tickets resolvidos).
  const people = useSupportPeople([me, ...myIds, ...tickets.map(t => t.assignee_user_id)]);
  const chooseQueue = (next: QueueFilter) => {
    setPersonId(null);
    setChosenQueue(next);
  };

  const selectedId = params.get('t');
  const selected = tickets.find(ticket => ticket.id === selectedId) ?? null;
  const select = (ticket: SupportTicket | null) =>
    setParams(ticket ? { t: ticket.id } : {}, { replace: true });
  const departmentName = (id: string | null) => departments.find(d => d.id === id)?.name ?? null;

  const changeStatus = async (status: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      await updateTicketStatus(selected.id, status);
      toast({ title: 'Estado atualizado', description: 'O colaborador foi avisado.' });
    } catch (error: unknown) {
      toast({
        title: 'O estado não foi atualizado',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const reply = async (message: string, files: File[]) => {
    if (!selected) return false;
    const { error, failed } = await supportAdminService.reply(selected, message, files);
    if (failed.length)
      toast({
        title: 'Alguns anexos não foram enviados',
        description: failed.join(', '),
        variant: 'destructive',
      });
    if (error) {
      toast({ title: 'A resposta não foi enviada', variant: 'destructive' });
      return false;
    }
    void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.replies(selected.id) });
    void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.attachments(selected.id) });
    void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.marks });
    // Responder a um ticket sem responsável fica com ele; o estado também pode mudar.
    refresh();
    void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.events(selected.id) });
    return true;
  };

  const assign = async (userId: string | null) => {
    if (!selected) return;
    setBusy(true);
    try {
      const { error } = await supportAdminService.assign(selected.id, userId);
      if (error) throw error;
      toast({
        title: userId ? 'Ticket atribuído' : 'Responsável retirado',
        description: userId ? `${people.nameOf(userId) ?? 'A pessoa'} foi avisada.` : undefined,
      });
      refresh();
      void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.events(selected.id) });
      void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.assignees(selected.id) });
    } catch (error: unknown) {
      toast({
        title: 'O ticket não foi atribuído',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const print = async (replies: { sender_role: string; message: string; created_at: string }[]) => {
    if (!selected) return;
    const logo = await getLogoBase64();
    const title = `Ticket de suporte — ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: pt })}`;
    openPrintPreview(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ticket de suporte</title>
<style>@page{size:A4 portrait;margin:1.5cm}body{font-family:Arial,sans-serif;color:#000;margin:0}</style>
</head><body>${getLogoHeaderHtml(logo, title)}${ticketPrintHtml(selected, replies, departmentName(selected.department_id))}</body></html>`,
      'Ticket de suporte'
    );
  };

  return (
    <div className="space-y-5">
      {renderHeader(summary.text)}
      <section
        className={cn(
          'flex h-[calc(100vh-13rem)] min-h-[520px] overflow-hidden rounded-[28px] bg-white shadow-rz-soft ring-1 ring-rz-line',
          className
        )}
      >
        <SupportSidebar
          queue={queue}
          onQueue={chooseQueue}
          counts={counts}
          workload={workload}
          people={people}
          personId={activePerson}
          onPerson={setPersonId}
        />
        <aside
          className={cn(
            'flex w-full min-w-0 flex-col border-rz-line lg:w-[380px] lg:shrink-0 lg:border-r',
            selected && 'hidden lg:flex'
          )}
        >
          <SupportFilters
            queue={queue}
            onQueue={chooseQueue}
            counts={counts}
            search={search}
            onSearch={setSearch}
            priority={priority}
            onPriority={setPriority}
            departmentId={departmentId}
            onDepartment={setDepartmentId}
            departments={departments}
          />
          <div className="rz-scroll min-h-0 flex-1 overflow-y-auto">
            {isLoading ? (
              <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-rz-primary" />
            ) : (
              <SupportTicketList
                tickets={visible}
                activityOf={activityOf}
                selectedId={selectedId}
                onSelect={select}
                departmentName={departmentName}
                people={people}
              />
            )}
          </div>
        </aside>
        <div className={cn('min-w-0 flex-1 flex-col', selected ? 'flex' : 'hidden lg:flex')}>
          {selected ? (
            <SupportTicketDetail
              key={selected.id}
              ticket={selected}
              departmentName={departmentName(selected.department_id)}
              onBack={() => select(null)}
              onStatus={status => void changeStatus(status)}
              onReply={reply}
              onPrint={replies => void print(replies)}
              onAssign={userId => void assign(userId)}
              meId={me}
              busy={busy}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-rz-muted">
              <span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-rz-primary-soft text-rz-primary">
                <Headset className="h-8 w-8" />
              </span>
              <p className="text-sm">Escolha um ticket para ver a conversa e responder.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
