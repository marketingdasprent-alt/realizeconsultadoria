import { expect, test } from '@playwright/test';
import {
  loginAs,
  newWorld,
  openTicket,
  QUEUE,
  PEOPLE,
  shot,
  startSupportMocks,
  T,
  ticketById,
  type World,
} from './support/ticketsWorld';

// Equipa de um departamento em /colaborador/suporte-equipa: o mesmo desk, só com os seus tickets
// (critério 7) e só se passa a quem pode tratar o departamento (critérios 1 e 2).

test.describe('Suporte (equipa)', () => {
  let world: World;

  test.beforeEach(async ({ page }) => {
    world = newWorld('team');
    await startSupportMocks(page, world);
    await loginAs(page, 'team');
    await page.goto('/colaborador/suporte-equipa');
    await expect(page.getByText('Pedido de declaração', { exact: true }).first()).toBeVisible();
  });

  test('só vê tickets do seu departamento e o cabeçalho conta só esses', async ({ page }) => {
    await expect(page.getByText('Erro no recibo de março')).toHaveCount(0); // Financeiro
    await expect(page.getByText(/^3 à espera · 2 sem responsável · 4 por resolver$/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Comigo\s*2$/ })).toBeVisible(); // Ana tem 2 em curso
    await shot(page, 'depois-equipa-lista');
  });

  test('"Passar a…" só oferece quem pode tratar o departamento', async ({ page }) => {
    await openTicket(page, 'Pedido de declaração');
    await expect(page.getByText(/Responsável:?\s*Ana Costa/)).toBeVisible();
    await page.getByRole('button', { name: /Passar a/ }).click();
    await expect(page.getByRole('menuitem', { name: /Sofia Pires/ })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /Rui/ })).toHaveCount(0);
    await shot(page, 'depois-equipa-passar-a');
  });

  test('responder a um ticket sem responsável fica-se com ele', async ({ page }) => {
    await openTicket(page, 'Subsídio de alimentação', QUEUE.semResponsavel);
    await page.getByPlaceholder(/Responder como Ana Costa/).fill('Vamos tratar disto.');
    await page.getByRole('button', { name: /^Enviar/ }).click();

    await expect(page.getByText('Vamos tratar disto.')).toBeVisible();
    await expect(page.getByText(/Responsável:?\s*Ana Costa/)).toBeVisible();
    expect(ticketById(world, T.subsidio).assignee_user_id).toBe(PEOPLE.ana.id);
  });
});
