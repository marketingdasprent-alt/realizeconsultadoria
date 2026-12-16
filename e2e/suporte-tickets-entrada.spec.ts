import { expect, test, type Page } from '@playwright/test';
import { loginAs, newWorld, shot, startSupportMocks, type Role } from './support/ticketsWorld';

// A entrada «Tickets»: quem é de um departamento abre nos tickets para responder e tem os pedidos
// que fez no separador ao lado; os outros veem só os seus pedidos.

const abrir = async (page: Page, role: Role, url: string) => {
  await startSupportMocks(page, newWorld(role));
  await loginAs(page, role);
  await page.goto(url);
};
const paraResponder = (page: Page) => page.getByRole('link', { name: 'Para responder' });
const filas = (page: Page) => page.getByRole('navigation', { name: 'Filas de tickets' });

test.describe('Entrada «Tickets» (membro de um departamento)', () => {
  test('os dois separadores, e o menu volta sempre aos tickets para responder', async ({
    page,
  }) => {
    await abrir(page, 'team', '/colaborador/tickets');
    await expect(filas(page)).toBeVisible();
    await page.getByRole('link', { name: 'Os meus pedidos' }).click();
    await expect(page).toHaveURL(/\?meus=1$/);
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await shot(page, 'tickets-membro-meus-pedidos');
    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await expect(page).toHaveURL(/\/colaborador\/tickets$/);
    await expect(filas(page)).toBeVisible();
  });

  test('«Pedir ajuda» (?novo=1) abre o pedido novo e fica nos meus pedidos', async ({ page }) => {
    await abrir(page, 'team', '/colaborador/tickets?novo=1');
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
    await expect(page).toHaveURL(/\/colaborador\/tickets\?meus=1$/);
  });
});

test.describe('Entrada «Tickets» (colaborador normal)', () => {
  test('vê a página de pedidos de sempre, sem separadores', async ({ page }) => {
    await abrir(page, 'employee', '/colaborador/tickets');
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await expect(paraResponder(page)).toHaveCount(0);
    await page.goto('/colaborador/tickets?novo=1');
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
  });
});

test.describe('Entrada «Tickets» em mobile (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('membro: separadores, lista e ticket cabem no ecrã', async ({ page }) => {
    await abrir(page, 'team', '/colaborador/tickets');
    await expect(paraResponder(page)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Comigo' })).toBeVisible();
    await shot(page, 'mobile-membro-lista');
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.getByText('Pedido de declaração', { exact: true }).click();
    await expect(page.getByRole('button', { name: 'Passar a um colega' })).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
    await shot(page, 'mobile-membro-ticket');
  });

  test('colaborador: página de pedidos', async ({ page }) => {
    await abrir(page, 'employee', '/colaborador/tickets');
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await expect(paraResponder(page)).toHaveCount(0);
  });
});
