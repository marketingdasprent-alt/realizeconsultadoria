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
import { useSupportTeam } from '@/modules/support/hooks/useSupportTeam';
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
  shortName,
  teamGroups,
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
  /**
   * Os tickets que a própria pessoa abriu: com eles aparece a fila "Pedidos que fiz". Os que não
   * estão em `tickets` (departamentos que não trata) só se leem, sem controlos de equipa.
   */
  ownTickets?: SupportTicket[];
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
  ownTickets,
  renderHeader,
  className,
}) => {
  const qc = useQueryClient();
  const marks = useReplyMarks();
  const [params, setParams] = useSearchParams();
  const me = useCurrentUserId();
  const myIds = useMyIdentityIds();
  // null = ainda sem escolha: abre em "Comigo" (ou em "Sem responsável" se não houver nenhum meu).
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

  const requestedIds = useMemo(
    () => (ownTickets ? new Set(ownTickets.map(ticket => ticket.id)) : undefined),
    [ownTickets]
  );
  // Os tickets que se tratam mais os pedidos próprios de outros departamentos (só leitura).
  const requestedTickets = useMemo(() => {
    if (!ownTickets) return tickets;
    const handled = new Set(tickets.map(ticket => ticket.id));
    return [...tickets, ...ownTickets.filter(ticket => !handled.has(ticket.id))];
  }, [tickets, ownTickets]);
  const filters = useMemo(
    () => ({ search, priority, departmentId, userIds: myIds, requestedIds }),
    [search, priority, departmentId, myIds, requestedIds]
  );
  const queues = useMemo(
    () => (requestedIds ? QUEUES : QUEUES.filter(item => item.key !== 'requested')),
    [requestedIds]
  );
  const hasMine = useMemo(
    () =>
      tickets.some(
        t => !!t.assignee_user_id && myIds.includes(t.assignee_user_id) && !isDone(t.status)
      ),
    [tickets, myIds]
  );
  const workload = useMemo(
    () =>
      workloadByAssignee(
        departmentId === 'all' ? tickets : tickets.filter(t => t.department_id === departmentId)
      ),
    [tickets, departmentId]
  );
  // A equipa dos departamentos em vista (o filtro de departamento, ou todos): quem foi adicionado
  // ao departamento mais a equipa da ficha. Sem equipa, mostra quem tem tickets atribuídos.
  const supportTeam = useSupportTeam();
  const teamIds = useMemo(
    () =>
      supportTeam.membersOf(departmentId === 'all' ? departments.map(d => d.id) : [departmentId]),
    [supportTeam, departmentId, departments]
  );
  // Nome e foto de todos os responsáveis e da equipa (também dos tickets resolvidos).
  const people = useSupportPeople([
    me,
    ...myIds,
    ...tickets.map(t => t.assignee_user_id),
    ...teamIds,
  ]);
  const teams = useMemo(
    () =>
      teamGroups(
        departmentId === 'all' ? departments : departments.filter(d => d.id === departmentId),
        supportTeam.membersOf,
        workload,
        { myIds, nameOf: people.nameOf }
      ),
    [departments, departmentId, supportTeam, workload, myIds, people]
  );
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
  // Só "Pedidos que fiz" inclui os pedidos de departamentos que a pessoa não trata.
  const visible = useMemo(
    () =>
      filterTickets(
        queue === 'requested' ? requestedTickets : tickets,
        { ...filters, queue, assigneeId: activePerson },
        activityOf
      ),
    [tickets, requestedTickets, filters, queue, activePerson, activityOf]
  );
  const counts = useMemo(() => {
    const result = { meus: 0, unassigned: 0, assigned: 0, done: 0, requested: 0 } as Record<
      MainQueue,
      number
    >;
    for (const item of queues) {
      result[item.key] = filterTickets(
        item.key === 'requested' ? requestedTickets : tickets,
        { ...filters, queue: item.key },
        activityOf
      ).length;
    }
    return result;
  }, [tickets, requestedTickets, filters, queues, activityOf]);
  // O que se está a ver, por palavras: o nome da fila não chega para saber de quem são os tickets.
  const heading = useMemo(() => {
    if (activePerson) {
      const name = people.nameOf(activePerson);
      return {
        label: name ? `Com ${shortName(name)}` : 'Com esta pessoa',
        hint: 'Tickets em aberto que esta pessoa está a tratar.',
      };
    }
    return (
      QUEUES.find(item => item.key === queue) ?? {
        label: 'Todos os tickets',
        hint: 'Em aberto e resolvidos, de todas as filas.',
      }
    );
  }, [activePerson, people, queue]);
  const summary = useMemo(() => deskSummary(tickets, activityOf), [tickets, activityOf]);
  const chooseQueue = (next: QueueFilter) => {
    setPersonId(null);
    setChosenQueue(next);
  };

  const selectedId = params.get('t');
  const selected = requestedTickets.find(ticket => ticket.id === selectedId) ?? null;
  // Pedido próprio de um departamento que não se trata: só leitura (sem estado, atribuição, nota
  // interna nem resposta como equipa).
  const readOnly = !!selected && !tickets.some(ticket => ticket.id === selected.id);
  const select = (ticket: SupportTicket | null) =>
    setParams(ticket ? { t: ticket.id } : {}, { replace: true });
  const departmentName = (id: string | null) => departments.find(d => d.id === id)?.name ?? null;

  const changeStatus = async (status: string) => {
    if (!selected || readOnly) return;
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
    if (!selected || readOnly) return false;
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
    if (!selected || readOnly) return;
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
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      {renderHeader(summary.text)}
      <section
        className={cn(
          'flex min-h-[360px] flex-1 overflow-hidden rounded-[28px] bg-white shadow-rz-soft ring-1 ring-rz-line',
          className
        )}
      >
        <SupportSidebar
          queue={queue}
          onQueue={chooseQueue}
          counts={counts}
          showOwnQueue={!!requestedIds}
          myIds={myIds}
          teams={teams}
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
            queues={queues}
            search={search}
            onSearch={setSearch}
            priority={priority}
            onPriority={setPriority}
            departmentId={departmentId}
            onDepartment={setDepartmentId}
            departments={departments}
          />
          <div className="px-5 pb-1 pt-3" aria-live="polite">
            <h2 className="text-[15px] font-bold">{heading.label}</h2>
            <p className="text-[12.5px] leading-snug text-rz-muted">{heading.hint}</p>
          </div>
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
                myIds={myIds}
                isOwnRequests={queue === 'requested'}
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
              readOnly={readOnly}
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
