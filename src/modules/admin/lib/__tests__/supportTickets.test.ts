import { describe, expect, it } from 'vitest';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';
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
  ticketOwner,
  turnText,
  ticketActivity,
  ticketPrintHtml,
  ticketCompanies,
  NO_SYSTEM,
  workloadByAssignee,
  type QueueFilter,
  type ReplyMark,
  type TicketEventRow,
  type TicketSort,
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
  const base = {
    queue: 'all' as const,
    search: '',
    priority: 'all',
    departmentId: 'all',
    ownerOf: () => 'free' as const,
  };

  it('mais urgentes: à espera primeiro, por prioridade e depois os mais antigos', () => {
    expect(filterTickets(tickets, { ...base, sort: 'urgency' }, activityOf).map(t => t.id)).toEqual(
      ['b', 'c', 'a']
    );
  });

  it('ordena pela data do pedido, mais recentes primeiro por omissão', () => {
    const dated = [
      ticket({ id: 'meio', priority: 'urgent', created_at: '2026-10-05T09:00:00Z' }),
      ticket({ id: 'velho', created_at: '2026-09-01T09:00:00Z' }),
      ticket({ id: 'novo', priority: 'low', created_at: '2026-10-20T09:00:00Z' }),
    ];
    const ids = (sort?: TicketSort) =>
      filterTickets(dated, { ...base, sort }, activityOf).map(t => t.id);
    expect(ids()).toEqual(['novo', 'meio', 'velho']);
    expect(ids('newest')).toEqual(['novo', 'meio', 'velho']);
    expect(ids('oldest')).toEqual(['velho', 'meio', 'novo']);
  });

  it('filters by queue and searches without accents', () => {
    expect(filterTickets(tickets, { ...base, queue: 'done' }, activityOf).map(t => t.id)).toEqual([
      'a',
    ]);
    expect(
      filterTickets(tickets, { ...base, search: 'ferias' }, activityOf).map(t => t.id)
    ).toEqual(['c']);
  });

  it('filtra por empresa e por sistema (também os sem sistema)', () => {
    const mixed = [
      ticket({ id: 'w', company_id: 'useauto', system_id: 'wegest' }),
      ticket({ id: 'u', company_id: 'useauto', system_id: 'useauto-sys' }),
      ticket({ id: 'x', company_id: 'realize', system_id: null }),
    ];
    const ids = (filters: { companyId?: string; systemId?: string }) =>
      filterTickets(mixed, { ...base, ...filters }, activityOf)
        .map(t => t.id)
        .sort();
    expect(ids({ companyId: 'useauto' })).toEqual(['u', 'w']);
    expect(ids({ systemId: 'wegest' })).toEqual(['w']);
    expect(ids({ systemId: NO_SYSTEM })).toEqual(['x']);
    expect(ids({ companyId: 'realize', systemId: 'wegest' })).toEqual([]);
    expect(ids({ companyId: 'all', systemId: 'all' })).toEqual(['u', 'w', 'x']);
  });
});

describe('ticketCompanies', () => {
  it('uma vez cada empresa, por nome', () => {
    const list = ticketCompanies([
      ticket({ id: '1', company_id: 'b', companies: { name: 'UseAuto' } }),
      ticket({ id: '2', company_id: 'a', companies: { name: 'Dasprent' } }),
      ticket({ id: '3', company_id: 'b', companies: { name: 'UseAuto' } }),
    ]);
    expect(list).toEqual([
      { id: 'a', name: 'Dasprent' },
      { id: 'b', name: 'UseAuto' },
    ]);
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
  const ownerOf = (t: SupportTicket) => ticketOwner(t, [ana]);
  const base = { search: '', priority: 'all', departmentId: 'all', ownerOf };
  const ids = (queue: QueueFilter) =>
    filterTickets(tickets, { ...base, queue }, activityOf)
      .map(t => t.id)
      .sort();

  it('em aberto: os meus e os que não têm ninguém, nunca os de um colega', () => {
    expect(ids('inbox')).toEqual(['a', 'c', 'e']);
    expect(ids('done')).toEqual(['d']);
    expect(ids('all')).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('resolvidos: também só os meus e os sem responsável', () => {
    const done = [
      ticket({ id: 'x', assignee_user_id: bruno, status: 'resolved' }),
      ticket({ id: 'y', assignee_user_id: null, status: 'closed' }),
    ];
    expect(filterTickets(done, { ...base, queue: 'done' }, activityOf).map(t => t.id)).toEqual([
      'y',
    ]);
  });

  it('contas unificadas: atribuído a qualquer uma das minhas contas é meu', () => {
    const worker = 'u-ana-worker';
    expect(ticketOwner(ticket({ assignee_user_id: worker }), [ana, worker])).toBe('mine');
    expect(ticketOwner(ticket({ assignee_user_id: bruno }), [ana, worker])).toBe('colleague');
  });

  it('um ticket de quem já saiu da equipa volta a aparecer; com a equipa por carregar, não', () => {
    const team = (members: string[]) => () => members;
    const left = ticket({ assignee_user_id: bruno });
    expect(ticketOwner(left, [ana], team([ana]))).toBe('left');
    expect(ticketOwner(left, [ana], team([ana, bruno]))).toBe('colleague');
    expect(ticketOwner(left, [ana], team([]))).toBe('colleague');
  });

  it('header summary: consigo · sem responsável, só em aberto', () => {
    expect(deskSummary(tickets, ownerOf)).toBe('2 consigo · 1 sem responsável');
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
    expect(turnText({ waitingOn: 'support' }, { isMine: true })).toBe('À espera da sua resposta');
    expect(turnText({ waitingOn: 'support' }, { isMine: false })).toBe('À espera de resposta');
    expect(turnText({ waitingOn: 'employee' }, { isMine: true })).toBe('À espera do colaborador');
    expect(turnText({ waitingOn: null }, { isMine: true })).toBe('Resolvido');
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
