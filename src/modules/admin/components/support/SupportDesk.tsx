import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Headset, Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { getLogoBase64, getLogoHeaderHtml } from '@/lib/logo-utils';
import { openPrintPreview } from '@/lib/print-preview';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';
import { useSupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { useSupportTeam } from '@/modules/support/hooks/useSupportTeam';
import { useReadOnOpen, useTicketUnread } from '@/modules/support/hooks/useTicketNotices';
import { useSupportSystems } from '@/modules/support/hooks/useSupportSystems';
import {
  SUPPORT_KEYS,
  useCurrentUserId,
  useMyIdentityIds,
  useReplyMarks,
  useSupportRealtime,
} from '../../hooks/useSupportConversation';
import {
  DEFAULT_SORT,
  deskSummary,
  filterTickets,
  isTicketSort,
  ticketActivity,
  teamGroups,
  ticketCompanies,
  ticketOwner,
  NO_SYSTEM,
  ticketPrintHtml,
  workloadByAssignee,
  type QueueFilter,
  type TicketSort,
} from '../../lib/supportTickets';
import { supportAdminService } from '../../services/supportAdminService';
import { SupportFilters } from './SupportFilters';
import { SupportSidebar } from './SupportSidebar';
import { SupportListMessage } from './SupportListMessage';
import { INBOX_SECTIONS, QUEUES, type MainQueue } from './supportQueues';
import { SupportTicketDetail } from './SupportTicketDetail';
import { SupportTicketList } from './SupportTicketList';

const SORT_KEY = 'rz-support-sort';

/** A ordem escolhida fica guardada neste browser. */
const savedSort = (): TicketSort => {
  try {
    const saved = window.localStorage.getItem(SORT_KEY);
    return isTicketSort(saved) ? saved : DEFAULT_SORT;
  } catch {
    return DEFAULT_SORT;
  }
};

interface SupportDeskProps {
  /** Os tickets dos departamentos desta pessoa (os de colegas não aparecem na lista). */
  tickets: SupportTicket[];
  isLoading: boolean;
  isError?: boolean;
  refetch: () => unknown;
  updateTicketStatus: (ticketId: string, status: string) => Promise<void>;
  /** Departamentos para o filtro (o filtro só aparece com mais de um). */
  departments: { id: string; name: string }[];
  /** Cabeçalho da página, com o resumo ("X consigo · Y sem responsável"). */
  renderHeader: (summary: string) => React.ReactNode;
  className?: string;
}

/**
 * Responder aos tickets do departamento: à esquerda as filas e a equipa, no meio os tickets que são
 * meus e os que ainda não têm ninguém, e à direita a conversa do ticket aberto. Atualiza sozinha
 * (tempo real).
 */
export const SupportDesk: React.FC<SupportDeskProps> = ({
  tickets,
  isLoading,
  isError = false,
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
  const { myIds, isLoading: loadingMe, refetch: refetchMe } = useMyIdentityIds();
  const listRef = useRef<HTMLDivElement>(null);
  // Com ?q= (os tickets de um cliente) procura em tudo, também no que está com colegas.
  const [queue, setQueue] = useState<QueueFilter>(() => (params.get('q') ? 'all' : 'inbox'));
  // ?q= (ex.: vindo de Admin → Realize Mail, os tickets de um cliente)
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const [priority, setPriority] = useState('all');
  const [departmentId, setDepartmentId] = useState('all');
  // Para quem desenvolve: só os tickets de uma empresa e/ou de um sistema (ex.: WeGest).
  const [companyId, setCompanyId] = useState('all');
  const [systemId, setSystemId] = useState('all');
  const [sort, setSort] = useState<TicketSort>(savedSort);
  const supportSystems = useSupportSystems();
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
  const ownerOf = useCallback(
    (ticket: SupportTicket) => ticketOwner(ticket, myIds, supportTeam.membersOf),
    [myIds, supportTeam]
  );
  const companies = useMemo(() => ticketCompanies(tickets), [tickets]);
  // Os sistemas das equipas em vista (os desativados também: há tickets antigos com eles).
  const systemOptions = useMemo(() => {
    const inView = departmentId === 'all' ? departments.map(d => d.id) : [departmentId];
    return supportSystems.systems.filter(s => inView.includes(s.department_id));
  }, [supportSystems.systems, departments, departmentId]);
  // Opção que deixou de existir (empresa sem tickets, sistema apagado): volta a "todos".
  const company = companies.some(c => c.id === companyId) ? companyId : 'all';
  const system =
    systemId === NO_SYSTEM || systemOptions.some(s => s.id === systemId) ? systemId : 'all';
  const filters = useMemo(
    () => ({ search, priority, departmentId, companyId: company, systemId: system, ownerOf }),
    [search, priority, departmentId, company, system, ownerOf]
  );
  const changeDepartment = (value: string) => {
    setDepartmentId(value);
    // O sistema escolhido pode não ser da nova equipa.
    setSystemId('all');
  };
  const changeSort = (value: TicketSort) => {
    setSort(value);
    listRef.current?.scrollTo?.({ top: 0 });
    try {
      window.localStorage.setItem(SORT_KEY, value);
    } catch {
      // Sem armazenamento (modo privado): a ordem vale só até sair da página.
    }
  };
  const visible = useMemo(
    () => filterTickets(tickets, { ...filters, queue, sort }, activityOf),
    [tickets, filters, queue, sort, activityOf]
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        QUEUES.map(({ key }) => [
          key,
          filterTickets(tickets, { ...filters, queue: key }, activityOf).length,
        ])
      ) as Record<MainQueue, number>,
    [tickets, filters, activityOf]
  );
  // Em aberto: os meus, depois os que ninguém tem. As outras filas são uma lista só.
  const sections =
    queue === 'inbox'
      ? INBOX_SECTIONS.map(section => ({
          ...section,
          tickets: visible.filter(ticket => ownerOf(ticket) === section.owner),
        })).filter(section => section.tickets.length > 0)
      : [];
  const summary = useMemo(() => deskSummary(tickets, ownerOf), [tickets, ownerOf]);
  const changeSearch = (value: string) => {
    setSearch(value);
    // Limpar a pesquisa de um cliente volta à fila normal.
    if (!value && queue === 'all') setQueue('inbox');
  };
  // Sem saber quem é a pessoa, os tickets dela pareciam de colegas e a lista aparecia incompleta.
  const loading = isLoading || loadingMe;
  const failed = (isError && !tickets.length) || !myIds.length;
  const retry = () => {
    if (!myIds.length) void refetchMe();
    refresh();
  };

  const selectedId = params.get('t');
  const selected = tickets.find(ticket => ticket.id === selectedId) ?? null;
  const { desk: unread } = useTicketUnread();
  useReadOnOpen(selected?.id ?? null);
  const select = (ticket: SupportTicket | null) =>
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        if (ticket) next.set('t', ticket.id);
        else next.delete('t');
        return next;
      },
      { replace: true }
    );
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

  const assign = async (person: { id: string; name: string } | null) => {
    if (!selected) return;
    setBusy(true);
    try {
      const { error } = await supportAdminService.assign(selected.id, person?.id ?? null);
      if (error) throw error;
      const isMe = !!person && myIds.includes(person.id);
      toast({
        title: !person
          ? 'Ticket sem responsável'
          : isMe
            ? 'O ticket ficou consigo'
            : `Ticket passado a ${person.name}`,
        description: person && !isMe ? 'A pessoa foi avisada.' : undefined,
      });
      refresh();
      void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.events(selected.id) });
      void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.assignees(selected.id) });
      // Já é de outra pessoa: sai da lista de quem o passou e o ticket fecha.
      if (person && !isMe) {
        select(null);
        // O botão que tinha o foco desapareceu com o ticket: o foco volta à lista.
        listRef.current?.focus();
      }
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
</head><body>${getLogoHeaderHtml(logo, title)}${ticketPrintHtml(selected, replies, departmentName(selected.department_id), supportSystems.nameOf(selected.system_id))}</body></html>`,
      'Ticket de suporte'
    );
  };

  const listProps = {
    activityOf,
    selectedId,
    onSelect: select,
    departmentName,
    systemName: supportSystems.nameOf,
    systemTint: supportSystems.tintOf,
    people,
    myIds,
    unread,
    showRequestDate: sort !== 'urgency',
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      {renderHeader(summary)}
      <section
        className={cn(
          'flex min-h-[360px] flex-1 overflow-hidden rounded-[28px] bg-white shadow-rz-soft ring-1 ring-rz-line',
          className
        )}
      >
        <SupportSidebar
          queue={queue}
          onQueue={setQueue}
          counts={counts}
          myIds={myIds}
          teams={teams}
          people={people}
        />
        <aside
          className={cn(
            'flex w-full min-w-0 flex-col border-rz-line lg:w-[380px] lg:shrink-0 lg:border-r',
            selected && 'hidden lg:flex'
          )}
        >
          <SupportFilters
            queue={queue}
            onQueue={setQueue}
            counts={counts}
            search={search}
            onSearch={changeSearch}
            priority={priority}
            onPriority={setPriority}
            departmentId={departmentId}
            onDepartment={changeDepartment}
            departments={departments}
            companyId={company}
            onCompany={setCompanyId}
            companies={companies}
            systemId={system}
            onSystem={setSystemId}
            systems={systemOptions}
            sort={sort}
            onSort={changeSort}
          />
          <div
            ref={listRef}
            tabIndex={-1}
            className="rz-scroll min-h-0 flex-1 overflow-y-auto outline-none"
          >
            {loading ? (
              <div role="status" aria-label="A carregar os tickets">
                <Loader2
                  className="mx-auto mt-10 h-6 w-6 animate-spin text-rz-primary"
                  aria-hidden
                />
              </div>
            ) : failed ? (
              <SupportListMessage text="Não foi possível carregar os tickets." onRetry={retry} />
            ) : !visible.length ? (
              <SupportListMessage
                text={
                  search || [priority, departmentId, company, system].some(value => value !== 'all')
                    ? 'Nenhum ticket com estes filtros.'
                    : queue === 'done'
                      ? 'Ainda não há tickets resolvidos.'
                      : 'Não há tickets em aberto para si.'
                }
              />
            ) : sections.length ? (
              sections.map(section => (
                <section key={section.owner} aria-label={section.label}>
                  <div className="sticky top-0 z-10 border-b border-rz-line bg-white px-5 py-2.5">
                    <h2 className="text-[14px] font-bold">
                      {section.label}{' '}
                      <span className="font-semibold text-rz-muted">{section.tickets.length}</span>
                    </h2>
                    <p className="text-[12px] text-rz-muted">{section.hint}</p>
                  </div>
                  <SupportTicketList tickets={section.tickets} {...listProps} />
                </section>
              ))
            ) : (
              <SupportTicketList tickets={visible} markUnassigned {...listProps} />
            )}
          </div>
        </aside>
        <div className={cn('min-w-0 flex-1 flex-col', selected ? 'flex' : 'hidden lg:flex')}>
          {selected ? (
            <SupportTicketDetail
              key={selected.id}
              ticket={selected}
              departmentName={departmentName(selected.department_id)}
              systemName={supportSystems.nameOf(selected.system_id)}
              systemTint={supportSystems.tintOf(selected.system_id)}
              onBack={() => select(null)}
              onStatus={status => void changeStatus(status)}
              onReply={reply}
              onPrint={replies => void print(replies)}
              onAssign={person => void assign(person)}
              meId={me}
              myIds={myIds}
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
