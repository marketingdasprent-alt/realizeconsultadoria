// Mundo simulado das Definições: tabelas em memória com os filtros simples do PostgREST que os
// ecrãs usam, por cima do mundo do Suporte (login, sessão e o resto dos pedidos).
import type { Page } from '@playwright/test';
import {
  DEPT_FIN,
  DEPT_RH,
  fulfillJson,
  loginAs,
  newWorld,
  startSupportMocks,
} from './ticketsWorld';

type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;

/**
 * super: Super Admin com ficha (a conta normal da casa); colaborador: sem administração;
 * painel: conta só de administração, sem ficha (também Super Admin).
 */
export type SettingsRole = 'super' | 'colaborador' | 'painel';

export interface SettingsWorld {
  tables: Tables;
  writes: { method: string; table: string; body: unknown }[];
  /** Nº de leituras por tabela ou função (para ver o que volta a ser pedido). */
  reads: Record<string, number>;
  /** Tabelas ou funções que respondem com erro. */
  failing: Set<string>;
  /** Demora de cada resposta, em milissegundos. */
  delay: number;
}

const uid = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const REALIZE = uid('a', 1);
export const USEAUTO = uid('a', 2);
const DEPARTMENTS = ['Administração', 'Comercial', 'Financeiro', 'Marketing', 'Recursos Humanos'];
const FUNCTIONS: [name: string, department: number | null, isAdmin: boolean][] = [
  ['Administrador Geral', 0, true],
  ['Diretor Comercial', 1, true],
  ['Comercial', 1, false],
  ['Contabilista', 2, false],
  ['Diretor de RH', 4, true],
  ['Técnico de RH', 4, true],
  ['Designer', 3, false],
  ['Estagiário', null, false],
];
/** nome, função, empresa; a primeira é a de quem entra (o mesmo id do mundo do Suporte). */
const STAFF: [name: string, fn: number | null, company: string][] = [
  ['Bruno Matos', 0, REALIZE],
  ['Ana Costa', 4, REALIZE],
  ['Carla Reis', 5, REALIZE],
  ['Diogo Faria', 1, USEAUTO],
  ['Eva Lopes', 2, USEAUTO],
  ['Filipe Melo', 2, USEAUTO],
  ['Gabriela Pinto', 3, REALIZE],
  ['Hugo Serra', 6, REALIZE],
  ['Inês Vaz', null, REALIZE],
];
export const functionId = (name: string) => uid('f', FUNCTIONS.findIndex(f => f[0] === name) + 1);
const groupOf = (positionId: unknown) => String(positionId).replace(/^f/, '9');
const ME = '10000000-0000-4000-8000-000000000004';

const seed = (): Tables => ({
  departments: DEPARTMENTS.map((name, i) => ({ id: uid('d', i + 101), name })),
  job_positions: FUNCTIONS.map(([name, department], i) => ({
    id: uid('f', i + 1),
    name,
    department_id: department === null ? null : uid('d', department + 101),
  })),
  admin_groups: FUNCTIONS.map(([name, , isAdmin], i) => ({
    id: uid('9', i + 1),
    name,
    job_position_id: uid('f', i + 1),
    is_active: isAdmin,
    admin_scope: i === 0 ? 'all' : i === 1 ? 'team' : 'company',
  })),
  admin_group_permissions: [
    ['employees', 'view', true, false],
    ['requests', 'approve', false, true],
  ].map(([module_key, topic_key, can_view, can_execute]) => ({
    group_id: groupOf(functionId('Diretor de RH')),
    module_key,
    topic_key,
    can_view,
    can_edit: can_execute,
    can_execute,
    scope: 'all',
  })),
  admin_group_support_departments: [
    { group_id: groupOf(functionId('Diretor de RH')), department_id: DEPT_RH },
  ],
  admin_group_companies: [],
  admin_group_company_groups: [],
  companies: [
    { id: REALIZE, name: 'Realize', nif: '500000001', is_active: true, group_id: uid('b', 1) },
    { id: USEAUTO, name: 'UseAuto', nif: '500000002', is_active: true, group_id: uid('b', 1) },
  ].map(c => ({ ...c, company_group_id: c.group_id })),
  company_groups: [{ id: uid('b', 1), name: 'Grupo Realize' }],
  employees: STAFF.map(([name, fn, company_id], i) => ({
    id: i === 0 ? 'e0000000-0000-4000-8000-000000000004' : uid('e', i + 200),
    user_id: i === 0 ? ME : uid('1', i + 200),
    admin_user_id: null,
    name,
    email: `${name.split(' ')[0].toLowerCase()}@exemplo.pt`,
    phone: '912 000 00' + i,
    is_active: true,
    position: fn === null ? null : FUNCTIONS[fn][0],
    department: fn === null ? null : (DEPARTMENTS[FUNCTIONS[fn][1] ?? -1] ?? null),
    company_id,
    companies: { id: company_id, name: company_id === REALIZE ? 'Realize' : 'UseAuto' },
    hire_date: '2024-01-10',
    manager_id: null,
  })),
  support_departments: [
    [DEPT_RH, 'Recursos Humanos', 'Contratos, férias e recibos'],
    [DEPT_FIN, 'Financeiro', 'Faturas e reembolsos'],
  ].map(([id, name, description], i) => ({
    id,
    name,
    description,
    is_active: true,
    sort_order: i + 1,
  })),
  support_ticket_subjects: [
    ['Férias e ausências', DEPT_RH, 'medium'],
    ['Recibo de vencimento', DEPT_RH, 'high'],
    ['Reembolso de despesas', DEPT_FIN, 'low'],
    ['Outro assunto', null, 'medium'],
  ].map(([label, department_id, default_priority], i) => ({
    id: uid('5', i + 1),
    label,
    department_id,
    default_priority,
    is_active: true,
    sort_order: i + 1,
  })),
  support_systems: [],
  notification_emails_absences: [{ id: uid('6', 1), email: 'rh@exemplo.pt', is_active: true }],
  notification_emails_birthdays: [],
  notification_emails_support: [
    { id: uid('6', 2), email: 'rh@exemplo.pt', is_active: true, department_id: DEPT_RH },
  ],
  notifications: [
    {
      id: uid('7', 1),
      title: 'Fecho do escritório a 24 de dezembro',
      message: 'O escritório fecha às 13h.',
      company_id: null,
      is_active: true,
      created_at: '2026-12-10T10:00:00Z',
    },
  ],
  work_schedules: [],
  profiles: [
    {
      user_id: '10000000-0000-4000-8000-000000000001',
      name: 'Sofia Pires',
      email: 'sofia@empresa-a.pt',
      phone: '',
    },
  ],
});

export const newSettingsWorld = (): SettingsWorld => ({
  tables: seed(),
  writes: [],
  reads: {},
  failing: new Set(),
  delay: 0,
});

const matches = (row: Row, column: string, filter: string): boolean => {
  if (filter.startsWith('not.')) return !matches(row, column, filter.slice(4));
  const value = row[column];
  if (filter === 'is.null') return value === null || value === undefined;
  if (filter.startsWith('is.')) return String(value) === filter.slice(3);
  if (filter.startsWith('eq.')) return String(value) === filter.slice(3);
  if (filter.startsWith('neq.')) return String(value) !== filter.slice(4);
  const list = filter.match(/^in\.\((.*)\)$/)?.[1];
  if (list !== undefined)
    return list
      .split(',')
      .map(v => v.replace(/^"|"$/g, ''))
      .includes(String(value));
  return true;
};
const NOT_FILTERS = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns', 'or']);

const rpc = (world: SettingsWorld, role: SettingsRole, name: string, body: Row): unknown => {
  const isSuper = role !== 'colaborador';
  const people = world.tables.employees;
  switch (name) {
    case 'rz_is_super_admin':
    case 'rz_is_admin':
      return isSuper;
    case 'rz_my_admin_company_ids':
    case 'rz_admin_company_ids':
      return isSuper ? world.tables.companies.map(c => c.id) : [];
    case 'account_switch_targets':
      return isSuper ? ['admin'] : [];
    case 'position_permission_group':
      return groupOf(body._position_id);
    case 'position_admin_summary':
      return world.tables.job_positions.map(p => {
        const group = world.tables.admin_groups.find(g => g.job_position_id === p.id);
        return {
          position_id: p.id,
          group_id: group?.id,
          admin_enabled: group?.is_active,
          permission_count: world.tables.admin_group_permissions.filter(
            x => x.group_id === group?.id
          ).length,
          member_count: people.filter(e => e.position === p.name).length,
        };
      });
    case 'org_department_leads':
      return [
        { employee_id: people[1].id, department: 'Recursos Humanos' },
        { employee_id: people[3].id, department: 'Comercial' },
      ];
    case 'my_equipment':
      return {
        equipments: [
          {
            id: '1',
            category: 'Portátil',
            brand: 'Lenovo',
            model: 'E14',
            serial: 'PF3X9Z',
            number: 'EQ-012',
          },
        ],
        phones: [],
        keys: 1,
      };
    default:
      return undefined;
  }
};

/** Entra na aplicação com o papel pedido e com as Definições simuladas. */
export const startSettings = async (page: Page, role: SettingsRole, world = newSettingsWorld()) => {
  const loginRole = role === 'painel' ? 'admin' : 'employee';
  await startSupportMocks(page, newWorld(loginRole));
  await page.route('**/*.supabase.co/rest/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const name = url.pathname.replace(/^.*\/rest\/v1\//, '');
    const table = name.replace(/^rpc\//, '');
    const method = request.method();
    const body = (method === 'GET' || method === 'HEAD' ? null : request.postDataJSON()) as Row;
    if (world.delay) await new Promise(resolve => setTimeout(resolve, world.delay));
    if (world.failing.has(table)) return fulfillJson(route, { message: 'falha simulada' }, 500);

    if (name.startsWith('rpc/')) {
      const answer = rpc(world, role, table, body ?? {});
      if (answer === undefined) return route.fallback();
      world.reads[table] = (world.reads[table] ?? 0) + 1;
      return fulfillJson(route, answer);
    }
    const rows = world.tables[table];
    if (!rows) return route.fallback();
    const one = (request.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const found = rows.filter(row =>
      [...url.searchParams].every(
        ([column, filter]) =>
          NOT_FILTERS.has(column) || column.includes('.') || matches(row, column, filter)
      )
    );
    const reply = (list: Row[], status = 200) =>
      fulfillJson(route, one ? (list[0] ?? null) : list, status);

    if (method === 'GET' || method === 'HEAD') {
      world.reads[table] = (world.reads[table] ?? 0) + 1;
      return reply(found);
    }
    world.writes.push({ method, table, body });
    if (method === 'POST') {
      const added = [body].flat().map((row: Row, i) => ({
        ...(rows[0] && 'id' in rows[0] ? { id: uid('c', world.writes.length * 100 + i) } : {}),
        ...row,
      }));
      rows.push(...added);
      return reply(added, 201);
    }
    if (method === 'DELETE') {
      world.tables[table] = rows.filter(row => !found.includes(row));
      return reply(found);
    }
    found.forEach(row => Object.assign(row, body));
    return reply(found);
  });
  await loginAs(page, loginRole);
  return world;
};
