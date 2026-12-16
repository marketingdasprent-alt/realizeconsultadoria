import { describe, expect, it } from 'vitest';
import type { SupportTicket } from '@/hooks/useAdminTickets';
import {
  assignmentText,
  conversationBubbles,
  conversationEntries,
  deskSummary,
  escapeHtml,
  filterTickets,
  shortName,
  statusLabel,
  teamGroups,
  teamWorkload,
  turnText,
  ticketActivity,
  ticketPrintHtml,
  workloadByAssignee,
  type QueueFilter,
  type ReplyMark,
  type TicketEventRow,
} from '../supportTickets';

const now = new Date('2026-10-23T12:00:00Z').getTime();

const ticket = (over: Partial<SupportTicket> = {}): SupportTicket => ({
  id: 't1',
  subject: 'Férias',
  message: 'Posso trocar as férias?',
  priority: 'medium',
  status: 'open',
  created_at: '2026-10-10T09:00:00Z',
  updated_at: '2026-10-10T09:00:00Z',
  resolved_at: null,
  admin_notes: null,
  employee_id: 'e1',
  company_id: 'c1',
  department_id: 'd1',
  employees: { name: 'Ana Ferreira', email: 'ana@x.pt' },
  companies: { name: 'DASP' },
  ...over,
});

const reply = (role: string, at: string): ReplyMark => ({
  ticket_id: 't1',
  sender_role: role,
  created_at: at,
});

describe('ticketActivity', () => {
  it('a new ticket nobody answered is awaiting, counting days', () => {
    const activity = ticketActivity(ticket(), [], now);
    expect(activity.awaiting).toBe(true);
    expect(activity.waitingDays).toBe(13);
  });

  it('answered by support is no longer awaiting, until the employee writes again', () => {
    expect(ticketActivity(ticket(), [reply('admin', '2026-10-11T10:00:00Z')], now).awaiting).toBe(
      false
    );
    expect(
      ticketActivity(
        ticket(),
        [reply('admin', '2026-10-11T10:00:00Z'), reply('employee', '2026-10-20T10:00:00Z')],
        now
      ).awaiting
    ).toBe(true);
  });

  it('old admin notes count as an answer; resolved tickets never wait', () => {
    expect(
      ticketActivity(
        ticket({ admin_notes: 'Tratado', updated_at: '2026-10-12T00:00:00Z' }),
        [],
        now
      ).awaiting
    ).toBe(false);
    expect(ticketActivity(ticket({ status: 'closed' }), [], now).awaiting).toBe(false);
  });
});

describe('filterTickets', () => {
  const tickets = [
    ticket({ id: 'a', subject: 'Cartão', message: 'Perdi o cartão', status: 'resolved' }),
    ticket({ id: 'b', subject: 'Recibo', message: 'Falta o recibo', priority: 'high' }),
    ticket({ id: 'c', subject: 'Férias', created_at: '2026-09-01T00:00:00Z' }),
  ];
  const activityOf = (t: SupportTicket) => ticketActivity(t, [], now);
  const base = { queue: 'all' as const, search: '', priority: 'all', departmentId: 'all' };

  it('awaiting first, by priority then oldest', () => {
    expect(filterTickets(tickets, base, activityOf).map(t => t.id)).toEqual(['b', 'c', 'a']);
  });

  it('filters by queue and searches without accents', () => {
    expect(filterTickets(tickets, { ...base, queue: 'done' }, activityOf).map(t => t.id)).toEqual([
      'a',
    ]);
    expect(
      filterTickets(tickets, { ...base, search: 'ferias' }, activityOf).map(t => t.id)
    ).toEqual(['c']);
  });
});

describe('impressão', () => {
  it('escapes everything the employee wrote', () => {
    const html = ticketPrintHtml(
      ticket({ message: '<img src=x onerror="alert(1)">', subject: '<b>x</b>' }),
      [
        {
          sender_role: 'employee',
          message: '<script>x()</script>',
          created_at: '2026-10-10T10:00:00Z',
        },
      ],
      null
    );
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;img');
    expect(escapeHtml(`"'&`)).toBe('&quot;&#39;&amp;');
  });

  it('shows "Fechado" as resolved', () => {
    expect(statusLabel('closed')).toBe('Resolvido');
    expect(statusLabel('in_progress')).toBe('Em curso');
  });
});

describe('conversationBubbles', () => {
  const first = { text: 'Preciso de ajuda', at: '2026-10-20T10:00:00Z' };
  const replies = [
    {
      id: 'r1',
      user_id: 'admin-1',
      sender_role: 'admin',
      message: 'Segue o ficheiro',
      created_at: '2026-10-21T09:00:00Z',
    },
  ];

  it('puts files next to the message from the same side', () => {
    const bubbles = conversationBubbles(first, null, replies, [
      { id: 'f1', uploaded_by: 'emp-1', created_at: '2026-10-20T10:00:30Z' },
      { id: 'f2', uploaded_by: 'admin-1', created_at: '2026-10-21T08:59:50Z' },
    ]);
    expect(bubbles.map(b => [b.key, b.files.map(f => f.id)])).toEqual([
      ['first', ['f1']],
      ['r1', ['f2']],
    ]);
  });

  it('keeps a late file as its own bubble, in time order', () => {
    const bubbles = conversationBubbles(first, 'Nota antiga', replies, [
      { id: 'f3', uploaded_by: 'emp-1', created_at: '2026-10-22T15:00:00Z' },
    ]);
    expect(bubbles.map(b => [b.key, b.fromEmployee])).toEqual([
      ['first', true],
      ['legacy', false],
      ['r1', false],
      ['file-f3', true],
    ]);
  });
});

describe('responsável do ticket', () => {
  const ana = 'u-ana';
  const bruno = 'u-bruno';
  const tickets = [
    ticket({ id: 'a', assignee_user_id: ana }),
    ticket({ id: 'b', assignee_user_id: bruno }),
    ticket({ id: 'c', assignee_user_id: null }),
    ticket({ id: 'd', assignee_user_id: ana, status: 'resolved' }),
    ticket({ id: 'e', assignee_user_id: ana }),
  ];
  const activityOf = (t: SupportTicket) => ticketActivity(t, [], now);
  const base = { search: '', priority: 'all', departmentId: 'all', userIds: [ana] };
  const ids = (queue: QueueFilter) =>
    filterTickets(tickets, { ...base, queue }, activityOf)
      .map(t => t.id)
      .sort();

  it('queues: Meus, Sem responsável, Atribuídos (a outra pessoa) e Resolvidos', () => {
    expect(ids('meus')).toEqual(['a', 'e']);
    expect(ids('unassigned')).toEqual(['c']);
    expect(ids('assigned')).toEqual(['b']);
    expect(ids('done')).toEqual(['d']);
  });

  it('nobody is "mine" while the session is unknown', () => {
    const list = filterTickets(tickets, { ...base, userIds: [], queue: 'meus' }, activityOf);
    expect(list).toEqual([]);
    const assigned = filterTickets(
      tickets,
      { ...base, userIds: [], queue: 'assigned' },
      activityOf
    );
    expect(assigned).toEqual([]);
  });

  it('merged accounts: a ticket assigned to any of my ids is mine, not "Atribuídos"', () => {
    const worker = 'u-ana-worker';
    const mine = [ana, worker];
    const list = [
      ticket({ id: 'w', assignee_user_id: worker }),
      ticket({ id: 'b', assignee_user_id: bruno }),
    ];
    const pick = (queue: QueueFilter) =>
      filterTickets(list, { ...base, userIds: mine, queue }, activityOf).map(t => t.id);
    expect(pick('meus')).toEqual(['w']);
    expect(pick('assigned')).toEqual(['b']);
  });

  it('shows one person only when chosen in "Equipa"', () => {
    const list = filterTickets(
      tickets,
      { ...base, queue: 'active', assigneeId: bruno },
      activityOf
    );
    expect(list.map(t => t.id)).toEqual(['b']);
  });

  it('header summary: à espera · sem responsável · por resolver', () => {
    expect(deskSummary(tickets, activityOf).text).toBe(
      '4 à espera · 1 sem responsável · 4 por resolver'
    );
  });

  it('workload counts only open tickets, busiest first', () => {
    expect(workloadByAssignee(tickets)).toEqual([
      { userId: ana, count: 2 },
      { userId: bruno, count: 1 },
    ]);
  });

  it('team: only the department members, with their open tickets (also zero)', () => {
    const thiago = 'u-thiago';
    expect(teamWorkload([thiago, bruno], workloadByAssignee(tickets))).toEqual([
      { userId: bruno, count: 1 },
      { userId: thiago, count: 0 },
    ]);
    // Ana tem tickets mas não é membro: não entra na equipa
    expect(teamWorkload([thiago], workloadByAssignee(tickets)).map(p => p.userId)).toEqual([
      thiago,
    ]);
  });

  it('team: repeated members once; members without a name go last in a tie', () => {
    const names: Record<string, string> = { 'u-a': 'Ana' };
    const list = teamWorkload(['u-x', 'u-a', 'u-a'], [], id => names[id] ?? null);
    expect(list.map(p => p.userId)).toEqual(['u-a', 'u-x']);
    // a contagem continua a mandar, mesmo sem nome
    expect(
      teamWorkload(['u-a', 'u-x'], [{ userId: 'u-x', count: 3 }], id => names[id] ?? null)[0].userId
    ).toBe('u-x');
  });

  it('"Pedidos que fiz": só os tickets pedidos pela própria pessoa, resolvidos incluídos', () => {
    const requestedIds = new Set(['a', 'd', 'c']);
    const list = filterTickets(tickets, { ...base, queue: 'requested', requestedIds }, activityOf);
    expect(list.map(t => t.id).sort()).toEqual(['a', 'c', 'd']);
    // sem a lista dos pedidos próprios a fila fica vazia
    expect(filterTickets(tickets, { ...base, queue: 'requested' }, activityOf)).toEqual([]);
  });

  it('team: ties go by name; no members falls back to who has tickets', () => {
    const names: Record<string, string> = { 'u-b': 'Bia', 'u-a': 'Ana' };
    expect(teamWorkload(['u-b', 'u-a'], [], id => names[id] ?? null).map(p => p.userId)).toEqual([
      'u-a',
      'u-b',
    ]);
    expect(teamWorkload([], workloadByAssignee(tickets))).toEqual(workloadByAssignee(tickets));
  });

  describe('teamGroups', () => {
    const departments = [
      { id: 'rh', name: 'Recursos Humanos' },
      { id: 'ti', name: 'Marketing | TI' },
    ];
    const workload = [{ userId: ana, count: 2 }];
    const options = { myIds: [ana], nameOf: () => null };

    it('one group per department, mine first, empty ones included', () => {
      const members: Record<string, string[]> = { rh: [], ti: [bruno, ana] };
      const groups = teamGroups(
        departments,
        ids => ids.flatMap(id => members[id]),
        workload,
        options
      );
      expect(groups).toEqual([
        {
          id: 'ti',
          name: 'Marketing | TI',
          people: [
            { userId: ana, count: 2 },
            { userId: bruno, count: 0 },
          ],
        },
        { id: 'rh', name: 'Recursos Humanos', people: [] },
      ]);
    });

    it('no members anywhere: one group with who has tickets, or none', () => {
      expect(teamGroups(departments, () => [], workload, options)).toEqual([
        { id: 'todos', name: null, people: workload },
      ]);
      expect(teamGroups(departments, () => [], [], options)).toEqual([]);
    });
  });

  it('turnText speaks to whoever is looking', () => {
    const other = { isMine: false, isOwnRequest: false };
    const mine = { isMine: true, isOwnRequest: false };
    const own = { isMine: false, isOwnRequest: true };
    expect(turnText({ waitingOn: 'support' }, mine)).toBe('À espera da sua resposta');
    expect(turnText({ waitingOn: 'support' }, other)).toBe('À espera de resposta');
    expect(turnText({ waitingOn: 'support' }, own)).toBe('À espera de resposta');
    expect(turnText({ waitingOn: 'employee' }, mine)).toBe('À espera do colaborador');
    expect(turnText({ waitingOn: 'employee' }, own)).toBe('Já lhe responderam');
    expect(turnText({ waitingOn: null }, mine)).toBe('Resolvido');
  });

  it('knows whose turn it is', () => {
    expect(ticketActivity(ticket(), [], now).waitingOn).toBe('support');
    expect(ticketActivity(ticket(), [reply('admin', '2026-10-11T10:00:00Z')], now).waitingOn).toBe(
      'employee'
    );
    expect(ticketActivity(ticket({ status: 'closed' }), [], now).waitingOn).toBeNull();
  });

  it('shortName: first name and last initial', () => {
    expect(shortName('Ana Costa')).toBe('Ana C.');
    expect(shortName('Ana Maria da Costa')).toBe('Ana C.');
    expect(shortName('Ana')).toBe('Ana');
    expect(shortName(null)).toBe('');
  });

  const names: Record<string, string> = { [ana]: 'Ana Costa', 'u-sofia': 'Sofia P.' };
  const nameOf = (id: string | null | undefined) => (id ? (names[id] ?? null) : null);
  const event = (over: Partial<TicketEventRow>): TicketEventRow => ({
    id: 'ev1',
    ticket_id: 't1',
    type: 'assigned',
    actor_id: 'u-sofia',
    from_user: null,
    to_user: ana,
    created_at: '2026-10-12T10:00:00Z',
    ...over,
  });

  it('assignment line says who passed it to whom', () => {
    expect(assignmentText(event({}), nameOf)).toBe('Ticket atribuído a Ana Costa por Sofia P.');
    expect(assignmentText(event({ actor_id: ana }), nameOf)).toBe('Ana Costa assumiu o ticket');
    expect(assignmentText(event({ type: 'unassigned', to_user: null }), nameOf)).toBe(
      'Responsável retirado por Sofia P.'
    );
    expect(assignmentText(event({ actor_id: 'x', to_user: 'y' }), nameOf)).toBe(
      'Ticket atribuído a outra pessoa por Alguém'
    );
  });

  it('puts the assignment line between the messages around it', () => {
    const bubbles = conversationBubbles(
      { text: 'Olá', at: '2026-10-10T09:00:00Z' },
      null,
      [
        {
          id: 'r1',
          sender_role: 'admin',
          created_at: '2026-10-13T09:00:00Z',
          user_id: ana,
          message: 'Bom dia',
        },
      ],
      []
    );
    expect(bubbles.map(b => b.byUserId)).toEqual([null, ana]);
    const entries = conversationEntries(bubbles, [event({})]);
    expect(entries.map(e => e.key)).toEqual(['first', 'event-ev1', 'r1']);
  });
});
