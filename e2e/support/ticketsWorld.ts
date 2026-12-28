// Mundo simulado do Suporte (BD em memória + rotas do Supabase) para os E2E dos tickets com
// responsável. Os 3 papéis (admin, equipa do departamento, colaborador) entram pelo ecrã de
// login real; a BD é que é simulada. A verificação com login real fica no roteiro de browser.
import type { Page, Route } from '@playwright/test';

export type Role = 'admin' | 'team' | 'employee';

export interface Person {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  department: string;
  avatarPath: string | null;
}

export const COMPANY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const DEPT_RH = 'd0000000-0000-4000-8000-000000000001';
export const DEPT_FIN = 'd0000000-0000-4000-8000-000000000002';

export const PEOPLE: Record<string, Person> = {
  sofia: {
    id: '10000000-0000-4000-8000-000000000001',
    employeeId: 'e0000000-0000-4000-8000-000000000001',
    name: 'Sofia Pires',
    email: 'sofia@empresa-a.pt',
    department: 'Recursos Humanos',
    avatarPath: null,
  },
  ana: {
    id: '10000000-0000-4000-8000-000000000002',
    employeeId: 'e0000000-0000-4000-8000-000000000002',
    name: 'Ana Costa',
    email: 'ana@empresa-a.pt',
    department: 'Recursos Humanos',
    avatarPath: 'avatars/ana.png',
  },
  rui: {
    id: '10000000-0000-4000-8000-000000000003',
    employeeId: 'e0000000-0000-4000-8000-000000000003',
    name: 'Rui Matos',
    email: 'rui@empresa-a.pt',
    department: 'Financeiro',
    avatarPath: null,
  },
  luis: {
    id: '10000000-0000-4000-8000-000000000006',
    employeeId: 'e0000000-0000-4000-8000-000000000006',
    name: 'Luís Nunes',
    email: 'luis@empresa-b.pt',
    department: 'Operações',
    avatarPath: null,
  },
  bruno: {
    id: '10000000-0000-4000-8000-000000000004',
    employeeId: 'e0000000-0000-4000-8000-000000000004',
    name: 'Bruno Matos',
    email: 'bruno@empresa-a.pt',
    department: 'Comercial',
    avatarPath: null,
  },
  clara: {
    id: '10000000-0000-4000-8000-000000000005',
    employeeId: 'e0000000-0000-4000-8000-000000000005',
    name: 'Clara Lima',
    email: 'clara@empresa-a.pt',
    department: 'Comercial',
    avatarPath: null,
  },
};

export const ROLE_OF: Record<Role, keyof typeof PEOPLE> = {
  admin: 'sofia',
  team: 'ana',
  employee: 'bruno',
};

export interface TicketRow {
  id: string;
  subject: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  department_id: string;
  employee_id: string;
  company_id: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  admin_notes: string | null;
  assignee_user_id: string | null;
  assigned_at: string | null;
  assigned_by: string | null;
}

export interface ReplyRow {
  id: string;
  ticket_id: string;
  user_id: string | null;
  sender_role: 'admin' | 'employee';
  message: string;
  created_at: string;
}

export interface EventRow {
  id: string;
  ticket_id: string;
  type: 'assigned' | 'unassigned';
  actor_id: string;
  from_user: string | null;
  to_user: string | null;
  created_at: string;
}

const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();

const ticket = (
  id: string,
  subject: string,
  owner: keyof typeof PEOPLE,
  department: string,
  extra: Partial<TicketRow> = {}
): TicketRow => ({
  id,
  subject,
  message: `Pedido: ${subject}`,
  priority: 'medium',
  status: 'open',
  department_id: department,
  employee_id: PEOPLE[owner].employeeId,
  company_id: COMPANY_ID,
  created_at: iso(5),
  updated_at: iso(5),
  resolved_at: null,
  admin_notes: null,
  assignee_user_id: null,
  assigned_at: null,
  assigned_by: null,
  ...extra,
});

export const T = {
  salario: 'b0000000-0000-4000-8000-000000000001',
  declaracao: 'b0000000-0000-4000-8000-000000000002',
  recibo: 'b0000000-0000-4000-8000-000000000003',
  subsidio: 'b0000000-0000-4000-8000-000000000004',
  ferias: 'b0000000-0000-4000-8000-000000000005',
  contrato: 'b0000000-0000-4000-8000-000000000006',
};

/** Estado inicial: 2 atribuídos a Ana, 1 a Rui (Financeiro), 2 sem responsável, 1 resolvido. */
export const seedTickets = (): TicketRow[] => [
  ticket(T.salario, 'Dúvidas sobre ordenado', 'bruno', DEPT_RH, {
    priority: 'high',
    status: 'in_progress',
    assignee_user_id: PEOPLE.ana.id,
    assigned_at: iso(5),
    assigned_by: PEOPLE.sofia.id,
  }),
  ticket(T.declaracao, 'Pedido de declaração', 'clara', DEPT_RH, {
    assignee_user_id: PEOPLE.ana.id,
    assigned_at: iso(2),
    assigned_by: PEOPLE.sofia.id,
  }),
  ticket(T.recibo, 'Erro no recibo de março', 'bruno', DEPT_FIN, {
    status: 'in_progress',
    assignee_user_id: PEOPLE.rui.id,
    assigned_at: iso(4),
    assigned_by: PEOPLE.sofia.id,
  }),
  ticket(T.subsidio, 'Subsídio de alimentação', 'clara', DEPT_RH),
  ticket(T.ferias, 'Férias do próximo ano', 'bruno', DEPT_RH, { priority: 'low' }),
  ticket(T.contrato, 'Contrato assinado', 'clara', DEPT_RH, {
    status: 'resolved',
    resolved_at: iso(1),
    assignee_user_id: PEOPLE.ana.id,
    assigned_at: iso(6),
    assigned_by: PEOPLE.sofia.id,
  }),
];

export const seedReplies = (): ReplyRow[] => [
  {
    id: 'c0000000-0000-4000-8000-000000000001',
    ticket_id: T.salario,
    user_id: PEOPLE.bruno.id,
    sender_role: 'employee',
    message: 'O valor do subsídio não bate certo com o contrato.',
    created_at: iso(5),
  },
  {
    id: 'c0000000-0000-4000-8000-000000000002',
    ticket_id: T.salario,
    user_id: PEOPLE.ana.id,
    sender_role: 'admin',
    message: 'Estou a confirmar com o processamento salarial.',
    created_at: iso(4),
  },
];

export const seedEvents = (): EventRow[] => [
  {
    id: 'd0000000-0000-4000-8000-000000000001',
    ticket_id: T.salario,
    type: 'assigned',
    actor_id: PEOPLE.sofia.id,
    from_user: null,
    to_user: PEOPLE.ana.id,
    created_at: iso(5),
  },
];

export interface World {
  role: Role;
  tickets: TicketRow[];
  replies: ReplyRow[];
  events: EventRow[];
  /** support_department_members: pessoas adicionadas à mão a um departamento de suporte. */
  members: { support_department_id: string; user_id: string }[];
  /** support_department_teams: departamentos da ficha ligados a um departamento de suporte. */
  links: { support_department_id: string; department: string }[];
  /** support_member_emails: email de notificação de cada pessoa, por departamento. */
  memberEmails: { support_department_id: string; user_id: string; email: string }[];
  /** Pedidos ao Supabase que o mundo não conhece (para o QA ver o que falta simular). */
  unhandled: string[];
  /** Escritas recebidas, por ordem (ex.: "rpc/rz_assign_ticket"). */
  writes: { path: string; body: unknown }[];
}

export const newWorld = (role: Role): World => ({
  role,
  tickets: seedTickets(),
  replies: seedReplies(),
  events: seedEvents(),
  members: [],
  links: [{ support_department_id: DEPT_FIN, department: 'Financeiro' }],
  memberEmails: [],
  unhandled: [],
  writes: [],
});

export const fulfillJson = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export const asObjectOrList = (route: Route, row: unknown | null) => {
  const accept = route.request().headers()['accept'] ?? '';
  if (accept.includes('application/vnd.pgrst.object+json')) {
    return row
      ? fulfillJson(route, row)
      : fulfillJson(route, { code: 'PGRST116', message: 'no rows', details: '', hint: '' }, 406);
  }
  return fulfillJson(route, row ? [row] : []);
};

export const userOf = (role: Role) => PEOPLE[ROLE_OF[role]];

export const mockUser = (role: Role) => {
  const p = userOf(role);
  return {
    id: p.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: p.email,
    user_metadata: { name: p.name },
    app_metadata: { provider: 'email' },
    created_at: '2025-01-01T00:00:00Z',
  };
};

/** Quem pode ser responsável: a equipa do departamento do ticket (ser admin não chega). */
export const eligibleFor = (departmentId: string): string[] =>
  departmentId === DEPT_RH ? [PEOPLE.ana.id, PEOPLE.luis.id] : [PEOPLE.rui.id];

/** Departamentos que cada papel atende (admin: todos; equipa: só o seu). */
export const departmentsOf = (role: Role): string[] =>
  role === 'admin' ? [DEPT_RH, DEPT_FIN] : role === 'team' ? [DEPT_RH] : [];

const departmentRows = () => [
  { id: DEPT_RH, name: 'Recursos Humanos', description: null, is_active: true, sort_order: 1 },
  { id: DEPT_FIN, name: 'Financeiro', description: null, is_active: true, sort_order: 2 },
];

const safeJson = (raw: string | null) => {
  try {
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return raw;
  }
};

/** Efeito dos gatilhos support_ticket_assign_guard/_log: assigned_*, evento e (aqui) sem aviso. */
const applyAssign = (world: World, t: TicketRow, to: string | null, actor: string) => {
  if (t.assignee_user_id === to) return;
  world.events.push({
    id: `d0000000-0000-4000-8000-${String(world.events.length + 1).padStart(12, '0')}`,
    ticket_id: t.id,
    type: to ? 'assigned' : 'unassigned',
    actor_id: actor,
    from_user: t.assignee_user_id,
    to_user: to,
    created_at: new Date().toISOString(),
  });
  t.assignee_user_id = to;
  t.assigned_at = to ? new Date().toISOString() : null;
  t.assigned_by = to ? actor : null;
};

const handleRoute = async (route: Route, world: World) => {
  const me = userOf(world.role);
  const user = mockUser(world.role);
  const request = route.request();
  const url = new URL(request.url());
  const path = url.pathname;
  const method = request.method();
  const isWrite = method !== 'GET' && method !== 'HEAD';

  if (path.endsWith('/auth/v1/token')) {
    return fulfillJson(route, {
      access_token: 'mock-access-token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: 'mock-refresh-token',
      user,
    });
  }
  if (path.endsWith('/auth/v1/user')) return fulfillJson(route, user);
  if (path.endsWith('/auth/v1/logout')) return fulfillJson(route, {});

  const body = isWrite ? safeJson(request.postData()) : undefined;
  if (isWrite) world.writes.push({ path: path.replace(/^.*v1\//, ''), body });

  // Definições → Departamentos de Suporte → Membros: lista, adicionar e remover
  const param = (name: string) => url.searchParams.get(name);
  const inList = (name: string) =>
    param(name)
      ?.match(/^in\.\((.*)\)$/)?.[1]
      .split(',')
      .map(value => value.replace(/^"|"$/g, ''));
  const supportDepartment = param('support_department_id')?.replace('eq.', '');
  if (path.endsWith('/rest/v1/support_department_members')) {
    if (method === 'POST') {
      for (const row of [body].flat() as World['members']) {
        if (
          !world.members.some(
            m => m.support_department_id === row.support_department_id && m.user_id === row.user_id
          )
        )
          world.members.push(row);
      }
      return fulfillJson(route, [], 201);
    }
    const userId = param('user_id')?.replace('eq.', '');
    const found = world.members.filter(
      m => m.support_department_id === supportDepartment && (!userId || m.user_id === userId)
    );
    if (method === 'DELETE') world.members = world.members.filter(m => !found.includes(m));
    return fulfillJson(route, found);
  }
  if (path.endsWith('/rest/v1/support_member_emails')) {
    if (method === 'POST') {
      const row = body as World['memberEmails'][number];
      world.memberEmails = [...world.memberEmails.filter(m => m.user_id !== row.user_id), row];
      return fulfillJson(route, [], 201);
    }
    return fulfillJson(
      route,
      world.memberEmails.filter(m => m.support_department_id === supportDepartment)
    );
  }
  // Acessos de email: a caixa da Ana e uma departamental partilhada com ela
  if (path.endsWith('/rest/v1/accesses')) {
    const ana = { name: PEOPLE.ana.name, user_id: PEOPLE.ana.id };
    return fulfillJson(route, [
      { username: 'ana.costa@empresa-a.pt', employees: ana, employee_department_emails: [] },
      {
        username: 'rh@empresa-a.pt',
        employees: null,
        employee_department_emails: [{ employees: { user_id: ana.user_id } }],
      },
    ]);
  }
  if (path.endsWith('/rest/v1/support_department_teams')) {
    const names = inList('department');
    const found = world.links.filter(
      l => l.support_department_id === supportDepartment && (!names || names.includes(l.department))
    );
    if (method === 'DELETE') world.links = world.links.filter(l => !found.includes(l));
    return fulfillJson(route, found);
  }
  // Fichas ligadas a contas de admin: nenhuma neste mundo.
  if (path.endsWith('/rest/v1/employees') && inList('admin_user_id')) {
    return fulfillJson(route, []);
  }
  const isPeopleQuery =
    inList('user_id') || param('department') || param('name')?.startsWith('ilike.');
  if (path.endsWith('/rest/v1/employees') && isPeopleQuery) {
    const ids = inList('user_id');
    const departments = inList('department');
    const name = param('name')
      ?.replace(/^ilike\.%|%$/g, '')
      .toLowerCase();
    return fulfillJson(
      route,
      Object.values(PEOPLE)
        .filter(
          p =>
            (!ids || ids.includes(p.id)) &&
            (!departments || departments.includes(p.department)) &&
            (!name || p.name.toLowerCase().includes(name))
        )
        .map(p => ({
          user_id: p.id,
          name: p.name,
          company_id: COMPANY_ID,
          department: p.department,
          is_active: true,
        }))
    );
  }
  if (path.endsWith('/rest/v1/employees')) {
    return asObjectOrList(route, {
      id: me.employeeId,
      user_id: me.id,
      company_id: COMPANY_ID,
      name: me.name,
      email: me.email,
      position: 'Colaborador',
      department: me.department,
      hire_date: '2024-01-10',
      is_active: true,
      companies: { name: 'Empresa A' },
    });
  }
  if (path.endsWith('/rest/v1/user_roles')) {
    return asObjectOrList(route, { role: world.role === 'admin' ? 'admin' : 'employee' });
  }
  if (path.endsWith('/rest/v1/rpc/rz_is_admin')) return fulfillJson(route, world.role === 'admin');
  if (path.endsWith('/rest/v1/rpc/rz_is_super_admin'))
    return fulfillJson(route, world.role === 'admin');
  if (path.endsWith('/rest/v1/support_departments')) {
    const allowed = departmentsOf(world.role);
    const rows = departmentRows();
    return fulfillJson(
      route,
      world.role === 'employee' ? rows : rows.filter(d => allowed.includes(d.id))
    );
  }
  if (path.endsWith('/rest/v1/rpc/rz_support_desk_departments')) {
    return fulfillJson(route, world.role === 'team' ? [DEPT_RH] : []);
  }
  // support_department_people(): a equipa de cada departamento (membros adicionados + ficha)
  if (path.endsWith('/rest/v1/rpc/support_department_people')) {
    const rows = [
      { support_department_id: DEPT_RH, user_id: PEOPLE.ana.id },
      { support_department_id: DEPT_RH, user_id: PEOPLE.luis.id },
      { support_department_id: DEPT_FIN, user_id: PEOPLE.rui.id },
    ];
    return fulfillJson(
      route,
      world.role === 'employee'
        ? []
        : rows.filter(r => departmentsOf(world.role).includes(r.support_department_id))
    );
  }

  // Cada papel só recebe o que a RLS deixaria ver
  const visible = (): TicketRow[] => {
    if (world.role === 'admin') return world.tickets;
    if (world.role === 'team') return world.tickets.filter(t => t.department_id === DEPT_RH);
    return world.tickets.filter(t => t.employee_id === me.employeeId);
  };
  const withJoins = (t: TicketRow) => {
    const owner = Object.values(PEOPLE).find(p => p.employeeId === t.employee_id)!;
    const assignee = Object.values(PEOPLE).find(p => p.id === t.assignee_user_id) ?? null;
    return {
      ...t,
      employees: { name: owner.name, email: owner.email },
      companies: { name: 'Empresa A' },
      assignee_name: assignee?.name ?? null,
      assignee_avatar_path: assignee?.avatarPath ?? null,
      assignee: assignee ? { name: assignee.name, avatar_path: assignee.avatarPath } : null,
    };
  };

  if (path.endsWith('/rest/v1/support_tickets') && !isWrite) {
    // «Os meus pedidos» pede só os da própria ficha
    const owner = param('employee_id')?.replace('eq.', '');
    const rows = visible().filter(t => !owner || t.employee_id === owner);
    return fulfillJson(route, rows.map(withJoins));
  }
  if (path.endsWith('/rest/v1/rpc/support_desk_tickets')) {
    return fulfillJson(route, visible().map(withJoins));
  }
  if (path.endsWith('/rest/v1/support_ticket_replies') && !isWrite) {
    const ticketFilter = url.searchParams.get('ticket_id')?.replace('eq.', '');
    const mine = new Set(visible().map(t => t.id));
    return fulfillJson(
      route,
      world.replies.filter(
        r => mine.has(r.ticket_id) && (!ticketFilter || r.ticket_id === ticketFilter)
      )
    );
  }
  if (path.endsWith('/rest/v1/support_ticket_replies') && method === 'POST') {
    const payload = body as Omit<ReplyRow, 'id' | 'created_at'>;
    world.replies.push({
      ...payload,
      id: `c0000000-0000-4000-8000-${String(world.replies.length + 1).padStart(12, '0')}`,
      created_at: new Date().toISOString(),
    });
    // Gatilho support_ticket_auto_assign: quem responde (não colaborador) a um ticket sem responsável fica com ele
    if (payload.sender_role !== 'employee' && payload.user_id) {
      const t = world.tickets.find(x => x.id === payload.ticket_id);
      if (t && !t.assignee_user_id) applyAssign(world, t, payload.user_id, me.id);
    }
    return fulfillJson(route, [], 201);
  }
  // rz_assign_ticket(p_ticket, p_user): admin ou equipa do departamento; p_user nulo retira
  if (path.endsWith('/rest/v1/rpc/rz_assign_ticket')) {
    const { p_ticket, p_user } = (body ?? {}) as { p_ticket: string; p_user: string | null };
    const t = world.tickets.find(x => x.id === p_ticket);
    if (!t || !departmentsOf(world.role).includes(t.department_id)) {
      return fulfillJson(
        route,
        { code: '42501', message: 'Sem permissão para atribuir este ticket' },
        403
      );
    }
    if (p_user && !eligibleFor(t.department_id).includes(p_user)) {
      return fulfillJson(
        route,
        {
          code: '23514',
          message: 'O responsável tem de ser administrador ou da equipa deste departamento',
        },
        400
      );
    }
    applyAssign(world, t, p_user, me.id);
    return route.fulfill({ status: 204, body: '' });
  }
  // support_ticket_assignees(p_ticket): quem pode ficar com o ticket + carga atual
  if (path.endsWith('/rest/v1/rpc/support_ticket_assignees')) {
    const { p_ticket } = (body ?? {}) as { p_ticket: string };
    const t = world.tickets.find(x => x.id === p_ticket);
    if (!t || !departmentsOf(world.role).includes(t.department_id)) {
      return fulfillJson(route, { code: '42501', message: 'Sem permissão' }, 403);
    }
    return fulfillJson(
      route,
      eligibleFor(t.department_id).map(uid => {
        const p = Object.values(PEOPLE).find(x => x.id === uid)!;
        return {
          user_id: uid,
          name: p.name,
          avatar_path: p.avatarPath,
          open_count: world.tickets.filter(
            x => x.assignee_user_id === uid && x.status !== 'resolved' && x.status !== 'closed'
          ).length,
        };
      })
    );
  }
  // support_people(p_users): nome e foto de quem responde
  if (path.endsWith('/rest/v1/rpc/support_people')) {
    const { p_users } = (body ?? {}) as { p_users: string[] };
    return fulfillJson(
      route,
      (p_users ?? [])
        .map(uid => Object.values(PEOPLE).find(x => x.id === uid))
        .filter(Boolean)
        .map(p => ({ user_id: p!.id, name: p!.name, avatar_path: p!.avatarPath }))
    );
  }
  if (path.endsWith('/rest/v1/support_ticket_events') && !isWrite) {
    const ticketFilter = url.searchParams.get('ticket_id')?.replace('eq.', '');
    const mine = new Set(visible().map(t => t.id));
    // Dono do ticket (colaborador) só vê atribuições; a equipa vê tudo
    return fulfillJson(
      route,
      world.events.filter(
        e => mine.has(e.ticket_id) && (!ticketFilter || e.ticket_id === ticketFilter)
      )
    );
  }
  if (path.endsWith('/rest/v1/support_tickets') && method === 'PATCH') {
    const id = url.searchParams.get('id')?.replace('eq.', '');
    const found = world.tickets.find(x => x.id === id);
    if (found) Object.assign(found, body);
    return fulfillJson(route, [], 204);
  }
  if (
    path.endsWith('/rest/v1/support_ticket_internal_notes') ||
    path.endsWith('/rest/v1/support_ticket_attachments')
  ) {
    return fulfillJson(route, []);
  }
  if (path.includes('/functions/v1/')) return fulfillJson(route, { ok: true });
  if (path.endsWith('/rest/v1/rpc/chat_directory')) return fulfillJson(route, []);
  // Conta unificada: ficha de colaborador + conta de admin ligada (é assim que o admin entra em /admin/…)
  if (path.endsWith('/rest/v1/rpc/account_switch_targets')) {
    return fulfillJson(route, world.role === 'admin' ? ['admin'] : []);
  }
  if (path.endsWith('/rest/v1/companies')) {
    return fulfillJson(route, [{ id: COMPANY_ID, name: 'Empresa A', is_active: true }]);
  }
  if (path.endsWith('/rest/v1/rpc/rz_my_admin_company_ids')) {
    return fulfillJson(route, world.role === 'admin' ? [COMPANY_ID] : []);
  }

  world.unhandled.push(`${method} ${path.replace(/^.*v1\//, '')}`);
  return fulfillJson(route, []);
};

export const startSupportMocks = async (page: Page, world: World) => {
  await page.routeWebSocket('**/*.supabase.co/**', ws => {
    ws.onMessage(() => {});
  });
  await page.route('**/*.supabase.co/**', route => handleRoute(route, world));
};

/** Entra pelo ecrã de login (a sessão fica na chave real do cliente Supabase). */
export const loginAs = async (page: Page, role: Role) => {
  const p = userOf(role);
  await page.goto('/');
  await page.getByLabel('Email', { exact: true }).fill(p.email);
  await page.getByLabel('Palavra-passe', { exact: true }).fill('SenhaTeste123!');
  await page.getByRole('button', { name: /entrar/i }).click();
  await page.waitForURL(/\/(admin|colaborador)/);
};

/** Prints para o relatório de QA: só quando QA_SHOTS=<pasta> está definido (no CI não escreve nada). */
export const shot = async (page: Page, name: string) => {
  const dir = process.env.QA_SHOTS;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${name}.png`, animations: 'disabled' });
};

/** Filas do desk (abre em «Em aberto»: os meus e os sem responsável). */
export const QUEUE = {
  aberto: /^Em aberto\s*\d/,
  resolvidos: /^Resolvidos\s*\d/,
} as const;

export const goQueue = async (page: Page, queue: RegExp) => {
  await page
    .getByRole('navigation', { name: 'Filas de tickets' })
    .getByRole('button', { name: queue })
    .click();
};

export const openTicket = async (page: Page, subject: string, queue?: RegExp) => {
  if (queue) await goQueue(page, queue);
  await page.getByText(subject, { exact: true }).first().click();
};

export const ticketById = (world: World, id: string) => world.tickets.find(t => t.id === id)!;
