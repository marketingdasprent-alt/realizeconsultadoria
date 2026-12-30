// Suporte (admin): estados, "à espera de resposta", filtros e a impressão (com o texto escapado).
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { matchesText } from '@/lib/text';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

/** Três estados para quem trabalha os tickets; "Fechado" (antigo) conta como resolvido. */
export interface ConversationFile {
  id: string;
  uploaded_by?: string;
  created_at?: string;
}

export interface ConversationBubble<F extends ConversationFile> {
  key: string;
  fromEmployee: boolean;
  text: string;
  at: string | null;
  files: F[];
  /** Quem do suporte escreveu (resposta) ou enviou o anexo; null na nota antiga. */
  byUserId: string | null;
}

/** Anexos até 2 minutos depois de uma mensagem do mesmo lado ficam juntos dela. */
const SAME_MOMENT_MS = 2 * 60_000;

/**
 * Pedido, nota antiga, respostas e anexos por ordem. Um anexo é do suporte quando quem o
 * enviou respondeu como admin neste ticket; os restantes são do colaborador.
 */
export const conversationBubbles = <F extends ConversationFile>(
  first: { text: string; at: string },
  legacyNote: string | null,
  replies: {
    id: string;
    user_id: string | null;
    sender_role: string;
    message: string;
    created_at: string;
  }[],
  files: F[]
): ConversationBubble<F>[] => {
  const admins = new Set(replies.filter(r => r.sender_role !== 'employee').map(r => r.user_id));
  const bubbles: ConversationBubble<F>[] = [
    { key: 'first', fromEmployee: true, text: first.text, at: first.at, files: [], byUserId: null },
    ...(legacyNote
      ? [
          {
            key: 'legacy',
            fromEmployee: false,
            text: legacyNote,
            at: null,
            files: [] as F[],
            byUserId: null,
          },
        ]
      : []),
    ...replies.map(reply => ({
      key: reply.id,
      fromEmployee: reply.sender_role === 'employee',
      text: reply.message,
      at: reply.created_at,
      files: [] as F[],
      byUserId: reply.sender_role === 'employee' ? null : reply.user_id,
    })),
  ];
  const time = (at: string | null) => new Date(at ?? first.at).getTime();
  for (const file of files) {
    const at = file.created_at ?? first.at;
    const fromEmployee = !admins.has(file.uploaded_by ?? null);
    const near = bubbles.find(
      b => b.fromEmployee === fromEmployee && Math.abs(time(b.at) - time(at)) < SAME_MOMENT_MS
    );
    if (near) near.files.push(file);
    else
      bubbles.push({
        key: `file-${file.id}`,
        fromEmployee,
        text: '',
        at,
        files: [file],
        byUserId: fromEmployee ? null : (file.uploaded_by ?? null),
      });
  }
  // A nota antiga (sem data) fica logo a seguir ao pedido.
  const rank = (b: ConversationBubble<F>) => (b.key === 'first' ? 0 : b.key === 'legacy' ? 1 : 2);
  return bubbles.sort((a, b) => rank(a) - rank(b) || time(a.at) - time(b.at));
};

export const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'Aberto' },
  { value: 'in_progress', label: 'Em curso' },
  { value: 'resolved', label: 'Resolvido' },
];

export const statusLabel = (status: string): string =>
  status === 'closed'
    ? 'Resolvido'
    : (STATUS_OPTIONS.find(option => option.value === status)?.label ?? status);

export const isDone = (status: string) => status === 'resolved' || status === 'closed';

export const PRIORITY_LABELS: Record<string, string> = {
  urgent: 'Urgente',
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};
const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** Uma resposta da conversa (só o necessário para a lista). */
export interface ReplyMark {
  ticket_id: string;
  sender_role: string;
  created_at: string;
}

/** De quem é a vez: do suporte (o colaborador escreveu por último) ou do colaborador. */
export type WaitingOn = 'support' | 'employee' | null;

export interface TicketActivity {
  /** A última palavra é do colaborador e o ticket não está resolvido. */
  awaiting: boolean;
  /** Resolvido: ninguém espera. */
  waitingOn: WaitingOn;
  lastActivityAt: string;
  /** Ainda só tem o pedido: ninguém escreveu na conversa. */
  isNew: boolean;
  /** Dias desde a última mensagem do colaborador por responder (0 se respondido). */
  waitingDays: number;
}

const DAY_MS = 24 * 3600 * 1000;

export const ticketActivity = (
  ticket: Pick<SupportTicket, 'status' | 'created_at' | 'updated_at' | 'admin_notes'>,
  replies: ReplyMark[],
  now = Date.now()
): TicketActivity => {
  let lastEmployee = ticket.created_at;
  // As notas antigas ("Notas do Admin") eram a resposta ao colaborador.
  let lastAdmin: string | null = ticket.admin_notes ? ticket.updated_at : null;
  for (const reply of replies) {
    if (reply.sender_role === 'employee') {
      if (reply.created_at > lastEmployee) lastEmployee = reply.created_at;
    } else if (!lastAdmin || reply.created_at > lastAdmin) {
      lastAdmin = reply.created_at;
    }
  }
  const awaiting = !isDone(ticket.status) && (!lastAdmin || lastEmployee > lastAdmin);
  const lastActivityAt = lastAdmin && lastAdmin > lastEmployee ? lastAdmin : lastEmployee;
  return {
    awaiting,
    waitingOn: isDone(ticket.status) ? null : awaiting ? 'support' : 'employee',
    lastActivityAt,
    isNew: replies.length === 0 && !lastAdmin,
    waitingDays: awaiting ? Math.floor((now - new Date(lastEmployee).getTime()) / DAY_MS) : 0,
  };
};

/**
 * Filas dos tickets: em aberto (os meus e os que ainda não têm ninguém), resolvidos, e tudo
 * ('all', só para procurar os tickets de um cliente com ?q=).
 */
export type QueueFilter = 'inbox' | 'done' | 'all';

/** De quem é um ticket, para quem está a ver a lista. */
export type TicketOwner = 'mine' | 'free' | 'left' | 'colleague';

/**
 * Meu, sem ninguém, de quem já não está na equipa ('left': alguém tem de lhe pegar) ou de um colega.
 * `teamOf` vazio (equipa por carregar ou sem membros) não chega para dizer que alguém saiu.
 */
export const ticketOwner = (
  ticket: Pick<SupportTicket, 'assignee_user_id' | 'department_id'>,
  myIds: readonly string[],
  teamOf: (departmentIds: readonly string[]) => string[] = () => []
): TicketOwner => {
  const assignee = ticket.assignee_user_id ?? null;
  if (!assignee) return 'free';
  if (myIds.includes(assignee)) return 'mine';
  const team = ticket.department_id ? teamOf([ticket.department_id]) : [];
  return team.length > 0 && !team.includes(assignee) ? 'left' : 'colleague';
};

/** Ordem da lista: pela data do pedido ou, em 'urgency', o que espera resposta há mais tempo. */
export type TicketSort = 'newest' | 'oldest' | 'urgency';

export const DEFAULT_SORT: TicketSort = 'newest';

export const SORT_OPTIONS: { value: TicketSort; label: string }[] = [
  { value: 'newest', label: 'Mais recentes' },
  { value: 'oldest', label: 'Mais antigos' },
  { value: 'urgency', label: 'Mais urgentes' },
];

export const isTicketSort = (value: string | null): value is TicketSort =>
  SORT_OPTIONS.some(option => option.value === value);

export interface TicketFilters {
  queue: QueueFilter;
  sort?: TicketSort;
  search: string;
  priority: string;
  departmentId: string;
  /** Empresa de quem pediu ('all' = todas). */
  companyId?: string;
  /** Sistema do ticket ('all' = todos, 'none' = sem sistema). */
  systemId?: string;
  ownerOf: (ticket: SupportTicket) => TicketOwner;
}

/** 'none' no filtro de sistema: os tickets sem sistema escolhido. */
export const NO_SYSTEM = 'none';

const inSystem = (systemId: string, ticket: SupportTicket): boolean =>
  systemId === 'all' ||
  (systemId === NO_SYSTEM ? !ticket.system_id : ticket.system_id === systemId);

/** As empresas que têm tickets (para o filtro), por nome. */
export const ticketCompanies = (tickets: SupportTicket[]): { id: string; name: string }[] => {
  const byId = new Map<string, string>();
  for (const ticket of tickets)
    if (ticket.company_id && !byId.has(ticket.company_id))
      byId.set(ticket.company_id, ticket.companies?.name || 'Sem nome');
  return [...byId]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
};

const inQueue = (queue: QueueFilter, ticket: SupportTicket, owner: TicketOwner): boolean =>
  queue === 'all' || (owner !== 'colleague' && isDone(ticket.status) === (queue === 'done'));

const requestedAt = (ticket: SupportTicket): number => new Date(ticket.created_at).getTime();

const compareTickets = (
  sort: TicketSort,
  activityOf: (ticket: SupportTicket) => TicketActivity
): ((a: SupportTicket, b: SupportTicket) => number) => {
  if (sort === 'newest') return (a, b) => requestedAt(b) - requestedAt(a);
  if (sort === 'oldest') return (a, b) => requestedAt(a) - requestedAt(b);
  // À espera primeiro (os mais antigos no topo), depois a atividade mais recente.
  return (a, b) => {
    const x = activityOf(a);
    const y = activityOf(b);
    if (x.awaiting !== y.awaiting) return x.awaiting ? -1 : 1;
    if (x.awaiting) {
      const urgency = (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
      return urgency || y.waitingDays - x.waitingDays;
    }
    return y.lastActivityAt.localeCompare(x.lastActivityAt);
  };
};

export const filterTickets = (
  tickets: SupportTicket[],
  filters: TicketFilters,
  activityOf: (ticket: SupportTicket) => TicketActivity
): SupportTicket[] =>
  tickets
    .filter(ticket => {
      if (!inQueue(filters.queue, ticket, filters.ownerOf(ticket))) return false;
      if (filters.priority !== 'all' && ticket.priority !== filters.priority) return false;
      if (filters.departmentId !== 'all' && ticket.department_id !== filters.departmentId)
        return false;
      const companyId = filters.companyId ?? 'all';
      if (companyId !== 'all' && ticket.company_id !== companyId) return false;
      if (!inSystem(filters.systemId ?? 'all', ticket)) return false;
      return matchesText(
        filters.search.trim(),
        ticket.subject,
        ticket.message,
        ticket.employees?.name,
        ticket.employees?.email,
        ticket.companies?.name
      );
    })
    .sort(compareTickets(filters.sort ?? DEFAULT_SORT, activityOf));

export const escapeHtml = (text: string | null | undefined): string =>
  (text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

interface PrintReply {
  sender_role: string;
  message: string;
  created_at: string;
}

/** Corpo da impressão de um ticket: tudo o que vem do colaborador vai escapado (sem HTML). */
export const ticketPrintHtml = (
  ticket: SupportTicket,
  replies: PrintReply[],
  departmentName: string | null,
  systemName: string | null = null
): string => {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 8px;font-weight:600;width:140px;border:1px solid #ddd;background:#f5f5f5;">${label}</td><td style="padding:4px 8px;border:1px solid #ddd;">${escapeHtml(value)}</td></tr>`;
  const when = (iso: string) => format(new Date(iso), 'dd/MM/yyyy HH:mm', { locale: pt });
  const conversation = replies
    .map(
      reply =>
        `<div style="margin-top:8px;padding:8px;border:1px solid #eee;border-radius:4px;background:${reply.sender_role === 'employee' ? '#f9f9f9' : '#eef4ff'}"><p style="margin:0 0 4px;font-size:12px;color:#555;">${reply.sender_role === 'employee' ? 'Colaborador' : 'Suporte'} · ${when(reply.created_at)}</p><p style="margin:0;font-size:13px;white-space:pre-wrap;">${escapeHtml(reply.message)}</p></div>`
    )
    .join('');
  return `<div style="margin-bottom:20px;">
  <h2 style="margin:0 0 4px 0;font-size:18px;">${escapeHtml(ticket.subject)}</h2>
  <table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:13px;">
    ${row('Colaborador', ticket.employees?.name ?? '-')}
    ${row('Empresa', ticket.companies?.name ?? '-')}
    ${departmentName ? row('Departamento', departmentName) : ''}
    ${systemName ? row('Sistema', systemName) : ''}
    ${row('Prioridade', PRIORITY_LABELS[ticket.priority] ?? ticket.priority)}
    ${row('Estado', statusLabel(ticket.status))}
    ${row('Data', when(ticket.created_at))}
  </table>
  <p style="font-weight:600;font-size:13px;margin:12px 0 4px 0;">Mensagem:</p>
  <p style="font-size:13px;white-space:pre-wrap;margin:0;padding:8px;background:#f9f9f9;border:1px solid #eee;border-radius:4px;">${escapeHtml(ticket.message)}</p>
  ${conversation ? `<p style="font-weight:600;font-size:13px;margin:12px 0 0 0;">Conversa:</p>${conversation}` : ''}
</div>`;
};

/** "Ana Costa" → "Ana C." (como nas filas e chips do suporte). */
export const shortName = (name: string | null | undefined): string => {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

/** Cabeçalho da página: "5 consigo · 31 sem responsável" (só os tickets em aberto). */
export const deskSummary = (
  tickets: SupportTicket[],
  ownerOf: (ticket: SupportTicket) => TicketOwner
): string => {
  const owners = tickets.filter(ticket => !isDone(ticket.status)).map(ownerOf);
  const count = (owner: TicketOwner) => owners.filter(item => item === owner).length;
  return `${count('mine')} consigo · ${count('free')} sem responsável`;
};

/** Tickets por resolver de cada pessoa (carga da equipa), do mais carregado para o menos. */
export const workloadByAssignee = (
  tickets: SupportTicket[]
): { userId: string; count: number }[] => {
  const counts = new Map<string, number>();
  for (const ticket of tickets) {
    if (isDone(ticket.status) || !ticket.assignee_user_id) continue;
    counts.set(ticket.assignee_user_id, (counts.get(ticket.assignee_user_id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([userId, count]) => ({ userId, count }))
    .sort((a, b) => b.count - a.count || a.userId.localeCompare(b.userId));
};

/**
 * A "Equipa" da barra lateral: quem pertence aos departamentos em vista, com os tickets abertos de
 * cada um (também 0). Sem ninguém na equipa (departamentos ainda sem membros) mostra quem tem
 * tickets atribuídos, como antes de haver equipas.
 */
export const teamWorkload = (
  memberIds: readonly string[],
  workload: { userId: string; count: number }[],
  nameOf: (userId: string) => string | null = () => null
): { userId: string; count: number }[] => {
  if (memberIds.length === 0) return workload;
  const counts = new Map(workload.map(item => [item.userId, item.count]));
  // Quem ainda não tem nome (a lista de nomes chega depois) vai sempre para o fim do empate.
  const byName = (a: string, b: string): number => {
    const x = nameOf(a);
    const y = nameOf(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return x.localeCompare(y, 'pt');
  };
  return [...new Set(memberIds)]
    .map(userId => ({ userId, count: counts.get(userId) ?? 0 }))
    .sort(
      (a, b) => b.count - a.count || byName(a.userId, b.userId) || a.userId.localeCompare(b.userId)
    );
};

export interface TeamGroup {
  id: string;
  /** null = não há equipas definidas: só quem tem tickets atribuídos. */
  name: string | null;
  people: { userId: string; count: number }[];
}

/**
 * A equipa de cada departamento em vista, com os tickets abertos de cada pessoa; os departamentos
 * de quem está a ver vêm primeiro. Se nenhum departamento tem membros, um só grupo com quem tem
 * tickets atribuídos, como antes de haver equipas.
 */
export const teamGroups = (
  departments: readonly { id: string; name: string }[],
  membersOf: (departmentIds: readonly string[]) => string[],
  workload: { userId: string; count: number }[],
  options: { myIds: readonly string[]; nameOf: (userId: string) => string | null }
): TeamGroup[] => {
  const groups = departments.map(({ id, name }) => {
    const memberIds = membersOf([id]);
    return {
      id,
      name,
      people: memberIds.length ? teamWorkload(memberIds, workload, options.nameOf) : [],
    };
  });
  if (groups.every(group => group.people.length === 0))
    return workload.length ? [{ id: 'todos', name: null, people: workload }] : [];
  const isMine = (group: TeamGroup) =>
    group.people.some(person => options.myIds.includes(person.userId));
  return groups.sort((a, b) => Number(isMine(b)) - Number(isMine(a)));
};

/** De quem é a vez, dito a quem está a ver a lista. */
export const turnText = (
  activity: Pick<TicketActivity, 'waitingOn'>,
  viewer: { isMine: boolean }
): string => {
  if (activity.waitingOn === null) return 'Resolvido';
  if (activity.waitingOn === 'employee') return 'À espera do colaborador';
  return viewer.isMine ? 'À espera da sua resposta' : 'À espera de resposta';
};

/** Atribuição ou retirada do responsável (a linha de sistema da conversa). */
export interface TicketEventRow {
  id: string;
  ticket_id: string;
  type: string;
  actor_id: string | null;
  from_user: string | null;
  to_user: string | null;
  created_at: string;
}

/** "Ticket atribuído a Ana Costa por Sofia P." (sem o "há N dias", que é do componente). */
export const assignmentText = (
  event: Pick<TicketEventRow, 'type' | 'actor_id' | 'to_user'>,
  nameOf: (userId: string | null | undefined) => string | null
): string => {
  const actor = nameOf(event.actor_id) ?? 'Alguém';
  if (event.type === 'unassigned') return `Responsável retirado por ${actor}`;
  const target = nameOf(event.to_user) ?? 'outra pessoa';
  return event.actor_id && event.actor_id === event.to_user
    ? `${target} assumiu o ticket`
    : `Ticket atribuído a ${target} por ${actor}`;
};

export type ConversationEntry<F extends ConversationFile> =
  | { kind: 'bubble'; key: string; bubble: ConversationBubble<F> }
  | { kind: 'event'; key: string; event: TicketEventRow };

/** Mensagens e atribuições por ordem (a nota antiga, sem data, fica logo após o pedido). */
export const conversationEntries = <F extends ConversationFile>(
  bubbles: ConversationBubble<F>[],
  events: TicketEventRow[]
): ConversationEntry<F>[] => {
  const entries: ConversationEntry<F>[] = bubbles.map(bubble => ({
    kind: 'bubble',
    key: bubble.key,
    bubble,
  }));
  for (const event of events) {
    const index = entries.findIndex(
      entry => entry.kind === 'bubble' && entry.bubble.at && entry.bubble.at > event.created_at
    );
    const entry: ConversationEntry<F> = { kind: 'event', key: `event-${event.id}`, event };
    if (index === -1) entries.push(entry);
    else entries.splice(index, 0, entry);
  }
  return entries;
};
