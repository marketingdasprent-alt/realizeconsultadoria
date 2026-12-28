import { expect, test, type Page } from '@playwright/test';
import {
  COMPANY_ID,
  fulfillJson,
  loginAs,
  newWorld,
  PEOPLE,
  shot,
  startSupportMocks,
} from './support/ticketsWorld';

// Diretor de departamento em Férias e Ausências: decide os pedidos da sua equipa (também os de quem
// está noutra empresa do grupo) e não decide o seu. Ana é a diretora; a BD é simulada.

const absence = (id: string, person: (typeof PEOPLE)[string], company: string) => ({
  id,
  status: 'pending',
  absence_type: 'vacation',
  training_mode: null,
  notes: null,
  rejection_reason: null,
  created_at: '2026-12-01T09:00:00Z',
  start_date: '2027-06-07',
  end_date: '2027-06-08',
  employee_id: person.employeeId,
  approved_by: null,
  employees: {
    id: person.employeeId,
    name: person.name,
    email: person.email,
    user_id: person.id,
    position: null,
    department: 'TVDE',
    companies: { id: company, name: company === COMPANY_ID ? 'Empresa A' : 'Empresa B' },
  },
  absence_periods: [
    {
      id: `p-${id}`,
      start_date: '2027-06-07',
      end_date: '2027-06-08',
      business_days: 2,
      status: 'pending',
      period_type: 'full_day',
      start_time: null,
      end_time: null,
    },
  ],
  absence_documents: [{ count: 0 }],
});

// Como os perfis reais de diretor: Pedidos e Colaboradores limitados à equipa.
const permission = (module: string, topic: string | null) => ({
  module_key: module,
  topic_key: topic,
  can_view: true,
  can_edit: false,
  can_execute: true,
  scope: 'team',
  view_scope: 'team',
  execute_scope: 'team',
  admin_groups: { is_active: true, is_super_admin: false },
});

const startDirectorMocks = async (page: Page) => {
  const rows = [
    absence('ab000000-0000-4000-8000-000000000001', PEOPLE.ana, COMPANY_ID),
    absence('ab000000-0000-4000-8000-000000000002', PEOPLE.bruno, COMPANY_ID),
    absence('ab000000-0000-4000-8000-000000000003', PEOPLE.luis, 'empresa-b'),
  ];
  const approved: string[] = [];
  await startSupportMocks(page, newWorld('team'));
  const on = (path: string, body: unknown) =>
    page.route(new RegExp(`supabase\\.co/rest/v1/${path}(\\?|$)`), route =>
      fulfillJson(route, body)
    );
  await on('rpc/account_switch_targets', ['admin']);
  await on('rpc/rz_is_admin', true);
  await on('admin_group_members', [{ group_id: 'g1' }]);
  await on('admin_group_permissions', [
    permission('requests', null),
    permission('requests', 'approve'),
    permission('employees', 'view'),
  ]);
  await on('rpc/rz_my_team_employee_ids', [PEOPLE.bruno.employeeId, PEOPLE.luis.employeeId]);
  await page.route(/supabase\.co\/rest\/v1\/absences(\?|$)/, async route => {
    if (route.request().method() !== 'PATCH') return fulfillJson(route, rows);
    const id = new URL(route.request().url()).searchParams.get('id')!.replace('eq.', '');
    approved.push(id);
    Object.assign(rows.find(row => row.id === id)!, route.request().postDataJSON());
    return route.fulfill({ status: 204, body: '' });
  });
  return approved;
};

test('o diretor aprova a equipa das duas empresas e não decide o seu pedido', async ({ page }) => {
  const approved = await startDirectorMocks(page);
  await loginAs(page, 'team');
  await page.goto('/admin/calendario?tab=pedidos');

  await expect(page.getByRole('button', { name: 'Aprovar pedido de Bruno Matos' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aprovar pedido de Luís Nunes' })).toBeVisible();
  await expect(page.getByText('Ana Costa', { exact: true }).last()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aprovar pedido de Ana Costa' })).toHaveCount(0);
  await shot(page, 'pedidos-diretor-lista');

  // Selecionar todos deixa o seu de fora
  await page.getByRole('checkbox', { name: 'Selecionar todos os pendentes' }).click();
  await expect(page.getByText('2 selecionados')).toBeVisible();
  await page.getByRole('button', { name: 'Limpar' }).click();

  await page.getByRole('listitem').filter({ hasText: 'Ana Costa' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Este pedido é seu: a decisão é de outra pessoa.')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Aprovar' })).toHaveCount(0);
  await shot(page, 'pedidos-diretor-proprio');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Aprovar pedido de Luís Nunes' }).click();
  await expect.poll(() => approved).toEqual(['ab000000-0000-4000-8000-000000000003']);
});
