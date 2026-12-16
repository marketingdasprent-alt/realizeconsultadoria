import { expect, test } from '@playwright/test';
import { loginAs, newWorld, shot, startSupportMocks, T } from './support/ticketsWorld';

// Ser administrador do sistema não dá tickets para responder: só quem é membro do departamento.
// Sofia é admin e não é membro de nenhum departamento.

test.describe('Tickets (administrador sem departamento)', () => {
  test.beforeEach(async ({ page }) => {
    await startSupportMocks(page, newWorld('admin'));
    await loginAs(page, 'admin');
  });

  test('vê só os seus pedidos, sem fila para responder', async ({ page }) => {
    await page.goto('/colaborador/tickets');
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Para responder' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Filas de tickets' })).toHaveCount(0);
    await shot(page, 'tickets-admin-sem-departamento');
  });

  test('o menu tem uma só entrada, «Tickets»', async ({ page }) => {
    await page.goto('/colaborador/tickets');
    const menu = page.getByRole('complementary', { name: 'Menu principal' });
    await expect(menu.getByRole('link', { name: 'Tickets', exact: true })).toHaveCount(1);
    await expect(menu.getByRole('link', { name: 'Suporte', exact: true })).toHaveCount(0);
  });

  test('o endereço antigo /admin/suporte leva a Tickets com o mesmo ticket', async ({ page }) => {
    await page.goto(`/admin/suporte?t=${T.salario}`);
    await expect(page).toHaveURL(new RegExp(`/colaborador/tickets\\?t=${T.salario}$`));
  });
});
