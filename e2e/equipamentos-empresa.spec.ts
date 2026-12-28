import { expect, test, type Page, type Route } from '@playwright/test';
import { fulfillJson, loginAs, newWorld, shot, startSupportMocks } from './support/ticketsWorld';

// Acessos → Equipamentos: a empresa do cartão SIM ou da entrega é livre, não tem de ser a da ficha
// do colaborador.

const REALIZE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const DASPRENT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LUIZ = 'e0000000-0000-4000-8000-0000000000a1';
const TELEMOVEL = 'f0000000-0000-4000-8000-000000000001';
const SIM = 'f0000000-0000-4000-8000-000000000002';
const ENTREGA = 'f0000000-0000-4000-8000-000000000003';

const companies = [
  { id: DASPRENT, name: 'DASPRENT RENT A CAR LDA', nif: '500000001', is_active: true },
  { id: REALIZE, name: 'REALIZE CONSULTADORIA', nif: '500000002', is_active: true },
];
const employees = [
  { id: 'e0000000-0000-4000-8000-0000000000a2', name: 'Carla Reis', company_id: DASPRENT },
  { id: LUIZ, name: 'Luiz Exemplo', company_id: REALIZE },
].map(e => ({ ...e, is_active: true, document_number: null, email: null }));

interface Write {
  method: string;
  body: Record<string, unknown>;
}

const abrir = async (
  page: Page,
  ver: 'sim' | 'entregas',
  rows: { assignments?: unknown[]; falha?: string } = {}
) => {
  const writes: Record<string, Write[]> = {
    phones: [],
    assignments: [],
    assignment_items: [],
    equipments: [],
  };
  await startSupportMocks(page, newWorld('admin'));
  await loginAs(page, 'admin');
  const table = (name: string, answer: (route: Route) => Promise<void>) =>
    page.route(new RegExp(`/rest/v1/${name}(\\?|$)`), route => {
      const method = route.request().method();
      if (method === 'GET') return answer(route);
      writes[name]?.push({ method, body: route.request().postDataJSON() });
      if (rows.falha === name) return fulfillJson(route, { message: 'falhou' }, 400);
      return fulfillJson(route, { id: ENTREGA }, method === 'POST' ? 201 : 200);
    });
  await table('companies', route => fulfillJson(route, companies));
  await table('phones', route =>
    fulfillJson(route, [
      {
        id: SIM,
        phone_number: '910000001',
        operator: 'MEO',
        company_id: DASPRENT,
        employee_id: null,
        companies: { name: companies[0].name },
        employees: null,
      },
    ])
  );
  await table('equipments', route =>
    fulfillJson(route, [
      {
        id: TELEMOVEL,
        brand: 'Samsung',
        model: 'A15',
        company_id: DASPRENT,
        employee_id: null,
        equipment_categories: { name: 'Telemóvel' },
      },
    ])
  );
  await table('assignments', route => fulfillJson(route, rows.assignments ?? []));
  await table('assignment_items', route => fulfillJson(route, []));
  await page.route(
    /\/rest\/v1\/employees\?.*document_number|\/rest\/v1\/employees\?select=id%2Cname%2Ccompany_id/,
    route => fulfillJson(route, employees)
  );
  await page.goto(`/admin/acessos?tab=equipamentos&ver=${ver}`);
  return writes;
};

const escolherLuiz = async (page: Page, campo: RegExp) => {
  await page.getByRole('dialog').getByLabel(campo).click();
  await page.getByPlaceholder(/Procurar por nome/).fill('luiz');
  await page.getByRole('option', { name: /Luiz Exemplo/ }).click();
};
const escolherEmpresa = async (page: Page, nome: RegExp) => {
  await page.getByRole('dialog').getByLabel('Empresa *').click();
  await page.getByRole('option', { name: nome }).click();
};

test('cartão SIM: colaborador da Realize com a empresa DASPRENT', async ({ page }) => {
  const writes = await abrir(page, 'sim');
  await page.getByRole('button', { name: 'Novo Cartão SIM' }).click();
  await escolherEmpresa(page, /DASPRENT/);
  await page
    .getByRole('dialog')
    .getByLabel(/^Colaborador/)
    .click();
  await expect(page.getByRole('option', { name: /Luiz Exemplo/ })).toBeVisible();
  await shot(page, 'sim-lista-colaboradores');
  await page.keyboard.press('Escape');
  await escolherLuiz(page, /^Colaborador/);
  await page.getByLabel('Telefone *').fill('910 123 456');
  await shot(page, 'sim-dasprent-luiz');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect.poll(() => writes.phones.length).toBe(1);
  expect(writes.phones[0].body).toMatchObject({ company_id: DASPRENT, employee_id: LUIZ });
});

test('cartão SIM: mudar de empresa não tira o colaborador escolhido', async ({ page }) => {
  await abrir(page, 'sim');
  await page.getByRole('button', { name: 'Novo Cartão SIM' }).click();
  await escolherLuiz(page, /^Colaborador/);
  await escolherEmpresa(page, /DASPRENT/);
  await expect(page.getByRole('dialog').getByLabel(/^Colaborador/)).toHaveText('Luiz Exemplo');
});

test('entrega: sugere a empresa do colaborador e deixa escolher outra', async ({ page }) => {
  const writes = await abrir(page, 'entregas');
  await page.getByRole('button', { name: /Criar Atribuição|Nova Atribuição/ }).click();
  await escolherLuiz(page, /^Colaborador/);
  const empresa = page.getByRole('dialog').getByLabel('Empresa *');
  await expect(empresa).toHaveText(/REALIZE/);
  await escolherEmpresa(page, /DASPRENT/);
  await expect(empresa).toHaveText(/DASPRENT/);
  await page.getByRole('button', { name: /Telemóvel/ }).click();
  await page.getByRole('dialog').getByRole('checkbox').first().click();
  await page.getByRole('combobox').filter({ hasText: 'Selecionar cartão SIM' }).click();
  await page.getByRole('option', { name: /910 000 001 - MEO - DASPRENT/ }).click();
  await shot(page, 'entrega-dasprent-luiz');
  await page.getByRole('button', { name: 'Criar Atribuição' }).last().click();
  await expect.poll(() => writes.assignments.length).toBe(1);
  expect(writes.assignments[0].body).toMatchObject({ company_id: DASPRENT, employee_id: LUIZ });
  await expect.poll(() => writes.phones.length).toBe(1);
  expect(writes.assignment_items[0].body).toMatchObject([
    { equipment_id: TELEMOVEL, phone_id: SIM },
  ]);
  expect(writes.equipments[0].body).toMatchObject({ status: 'assigned', employee_id: LUIZ });
  expect(writes.phones[0].body).toMatchObject({ employee_id: LUIZ });
});

test('entrega: se o equipamento não ficar gravado, avisa em vez de dizer que correu bem', async ({
  page,
}) => {
  await abrir(page, 'entregas', { falha: 'equipments' });
  await page.getByRole('button', { name: /Criar Atribuição|Nova Atribuição/ }).click();
  await escolherLuiz(page, /^Colaborador/);
  await page.getByRole('button', { name: /Telemóvel/ }).click();
  await page.getByRole('dialog').getByRole('checkbox').first().click();
  await page.getByRole('button', { name: 'Criar Atribuição' }).last().click();
  await expect(page.getByText('Erro ao criar atribuição', { exact: true }).first()).toBeVisible();
});

test('entrega já feita: dá para corrigir a empresa', async ({ page }) => {
  const writes = await abrir(page, 'entregas', {
    assignments: [
      {
        id: ENTREGA,
        employee_id: LUIZ,
        company_id: REALIZE,
        status: 'active',
        assigned_date: '2026-12-01',
        keys_count: null,
        keys_locations: [],
        employees: { name: 'Luiz Exemplo', document_number: null },
        companies: { name: 'REALIZE CONSULTADORIA', nif: '500000002' },
        assignment_items: [
          {
            id: 'i1',
            equipment_id: TELEMOVEL,
            phone_id: null,
            equipments: { brand: 'Samsung', equipment_categories: { name: 'Telemóvel' } },
          },
        ],
      },
    ],
  });
  await page.getByRole('button', { name: 'Editar' }).click();
  await expect(page.getByRole('dialog').getByLabel('Empresa *')).toHaveText(/REALIZE/);
  await escolherEmpresa(page, /DASPRENT/);
  await page.getByRole('button', { name: 'Atualizar Atribuição' }).click();
  await expect.poll(() => writes.assignments.length).toBe(1);
  expect(writes.assignments[0]).toMatchObject({ method: 'PATCH', body: { company_id: DASPRENT } });
});
