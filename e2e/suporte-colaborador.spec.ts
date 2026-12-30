import { expect, test } from '@playwright/test';
import {
  DEPT_FIN,
  fulfillJson,
  loginAs,
  newWorld,
  openTicket,
  shot,
  startSupportMocks,
} from './support/ticketsWorld';

// Colaborador em /colaborador/tickets: vê quem respondeu (nome e foto), o responsável, nada interno,
// nem tickets de outras pessoas (critério 6).

test.describe('Tickets (colaborador)', () => {
  test.beforeEach(async ({ page }) => {
    await startSupportMocks(page, newWorld('employee'));
    await loginAs(page, 'employee');
    await page.goto('/colaborador/tickets');
    await expect(page.getByText('Dúvidas sobre ordenado', { exact: true }).first()).toBeVisible();
  });

  test('só vê os seus tickets', async ({ page }) => {
    await expect(page.getByText('Férias do próximo ano', { exact: true })).toBeVisible();
    await expect(page.getByText('Pedido de declaração')).toHaveCount(0); // da Clara
    await expect(page.getByText('Subsídio de alimentação')).toHaveCount(0); // da Clara
  });

  test('as respostas mostram o nome de quem respondeu, não "Recursos Humanos"', async ({
    page,
  }) => {
    await openTicket(page, 'Dúvidas sobre ordenado');
    const conversa = page.getByText('Estou a confirmar com o processamento salarial.');
    await expect(conversa).toBeVisible();
    await expect(page.getByText('Ana Costa').first()).toBeVisible();
    await expect(page.getByText('Recursos Humanos', { exact: true })).toHaveCount(0);
    await expect(page.getByText(/Responsável:?\s*Ana Costa/)).toBeVisible();
    await shot(page, 'depois-colaborador-conversa');
  });

  test('sem responsável mostra "A aguardar atribuição"', async ({ page }) => {
    await openTicket(page, 'Férias do próximo ano');
    await expect(page.getByText(/A aguardar atribuição/)).toBeVisible();
  });

  test('não vê eventos internos nem a lista da equipa', async ({ page }) => {
    await openTicket(page, 'Dúvidas sobre ordenado');
    await expect(page.getByText(/Passar a/)).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Filas do suporte' })).toHaveCount(0);
    await expect(page.getByText('Equipa', { exact: true })).toHaveCount(0);
    await expect(page.getByText(/Sem responsável/)).toHaveCount(0);
    await expect(page.getByText(/Responder como/)).toHaveCount(0);
  });

  test('ao enviar um pedido, a confirmação diz a equipa escolhida e não "RH"', async ({ page }) => {
    await page.route('**/rest/v1/support_ticket_subjects*', route =>
      fulfillJson(route, [
        { id: 's1', label: 'Faturas', default_priority: 'medium', department_id: DEPT_FIN },
      ])
    );
    let sent: { department_id?: string } | undefined;
    await page.route('**/rest/v1/support_tickets*', route => {
      if (route.request().method() !== 'POST') return route.fallback();
      sent = route.request().postDataJSON();
      return fulfillJson(route, { id: 'b0000000-0000-4000-8000-0000000000ff' }, 201);
    });

    await expect(page.getByRole('heading', { name: 'Precisa de ajuda?' })).toBeVisible();
    await page.goto('/colaborador/tickets?novo=1');
    const dialog = page.getByRole('dialog', { name: 'Novo pedido' });
    await dialog.getByRole('button', { name: 'Financeiro' }).click();
    await dialog.getByRole('button', { name: 'Faturas' }).click();
    await dialog.getByLabel('Descreva o pedido').fill('Preciso de uma segunda via.');
    await dialog.getByRole('button', { name: 'Enviar pedido' }).click();

    await expect(
      page.getByText('Pedido enviado à equipa de Financeiro', { exact: true })
    ).toBeVisible();
    expect(sent?.department_id).toBe(DEPT_FIN);
    await shot(page, 'colaborador-pedido-enviado');
  });
});
