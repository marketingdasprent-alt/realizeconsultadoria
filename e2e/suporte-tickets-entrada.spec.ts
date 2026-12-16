import { expect, test, type Page } from '@playwright/test';
import { loginAs, newWorld, shot, startSupportMocks, T, type Role } from './support/ticketsWorld';

// QA da entrada «Tickets» (commit 31b1585): quem trata tickets cai no Suporte; os pedidos próprios
// ficam em «Os meus pedidos» (?meus=1) com «Voltar ao Suporte»; os outros papéis veem a página de sempre.

const abrir = async (page: Page, role: Role, url: string) => {
  await startSupportMocks(page, newWorld(role));
  await loginAs(page, role);
  await page.goto(url);
};

/** Administrador de empresa: é admin, mas sem o módulo Suporte (é da plataforma). */
const abrirAdminSemSuporte = async (page: Page, url: string) => {
  await startSupportMocks(page, newWorld('admin'));
  await page.route('**/rest/v1/rpc/rz_is_super_admin', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: 'false' })
  );
  await loginAs(page, 'admin');
  await page.goto(url);
};

const voltarAoSuporte = (page: Page) => page.getByRole('link', { name: 'Voltar ao Suporte' });

test.describe('Entrada «Tickets» (admin com módulo Suporte)', () => {
  test('?t=<id> abre a página pessoal e fica lá (sem redirect, com «Voltar ao Suporte»)', async ({
    page,
  }) => {
    await abrir(page, 'admin', `/colaborador/tickets?t=${T.salario}`);
    await expect(voltarAoSuporte(page)).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/\/colaborador\/tickets\?t=/);
    await expect(page.getByRole('tab', { name: 'Os meus tickets' })).toHaveCount(0);
    await expect(page.getByRole('tablist', { name: 'Secção' })).toHaveCount(0);
  });

  test('«Voltar ao Suporte» regressa às filas', async ({ page }) => {
    await abrir(page, 'admin', '/colaborador/tickets?meus=1');
    await voltarAoSuporte(page).click();
    await expect(page).toHaveURL(/\/admin\/suporte$/);
    await expect(page.getByRole('navigation', { name: 'Filas do suporte' })).toBeVisible();
  });

  test('menu lateral «Tickets» a partir de «Os meus pedidos» volta a abrir no Suporte', async ({
    page,
  }) => {
    await abrir(page, 'admin', '/colaborador/tickets?meus=1');
    await expect(voltarAoSuporte(page)).toBeVisible();
    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/suporte$/);
  });

  test('menu lateral «Tickets» a partir da página pessoal aberta por ?novo=1 abre no Suporte', async ({
    page,
  }) => {
    await abrir(page, 'admin', '/colaborador/tickets?novo=1');
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/suporte$/);
  });
});

test.describe('Entrada «Tickets» (colaborador normal)', () => {
  test('vê a página de pedidos de sempre, sem «Voltar ao Suporte» nem separadores', async ({
    page,
  }) => {
    await abrir(page, 'employee', '/colaborador/tickets');
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await expect(page).toHaveURL(/\/colaborador\/tickets$/);
    await expect(voltarAoSuporte(page)).toHaveCount(0);
    await expect(page.getByRole('tablist', { name: 'Secção' })).toHaveCount(0);
    await shot(page, 'sem-aba-colaborador-pedidos');
  });

  test('?meus=1 e ?novo=1 também não mostram «Voltar ao Suporte»', async ({ page }) => {
    await abrir(page, 'employee', '/colaborador/tickets?meus=1');
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await expect(voltarAoSuporte(page)).toHaveCount(0);
    await page.goto('/colaborador/tickets?novo=1');
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
    await expect(page).toHaveURL(/\/colaborador\/tickets/);
  });
});

test.describe('Entrada «Tickets» (administrador de empresa, sem módulo Suporte)', () => {
  test('vê a página de pedidos de sempre, sem «Voltar ao Suporte»', async ({ page }) => {
    await abrirAdminSemSuporte(page, '/colaborador/tickets');
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page).toHaveURL(/\/colaborador\/tickets$/);
    await expect(voltarAoSuporte(page)).toHaveCount(0);
    await shot(page, 'sem-aba-admin-sem-suporte-pedidos');
  });
});

test.describe('Entrada «Tickets» em mobile (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('admin: Tickets abre no Suporte com «Novo pedido» e cabe no ecrã', async ({ page }) => {
    await abrir(page, 'admin', '/colaborador/tickets');
    await expect(page).toHaveURL(/\/admin\/suporte$/);
    const novo = page.getByRole('button', { name: 'Novo pedido' });
    await expect(novo).toBeVisible();
    await expect(page.getByRole('link', { name: 'Os meus pedidos' })).toHaveCount(0);
    await shot(page, 'mobile-admin-suporte');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await novo.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);

    await novo.click();
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
    await shot(page, 'mobile-admin-novo-pedido');
  });

  test('colaborador: página de pedidos sem «Voltar ao Suporte»', async ({ page }) => {
    await abrir(page, 'employee', '/colaborador/tickets');
    await expect(page.getByRole('button', { name: 'Novo pedido' })).toBeVisible();
    await expect(voltarAoSuporte(page)).toHaveCount(0);
    await shot(page, 'mobile-colaborador-pedidos');
  });
});
