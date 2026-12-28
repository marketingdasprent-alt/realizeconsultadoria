import { expect, test, type Page } from '@playwright/test';
import { functionId, newSettingsWorld, startSettings } from './support/settingsWorld';

// Definições: menu único com as páginas da empresa e da conta, permissões por função e troca de
// página sem voltar a carregar.

const BASE = '/colaborador/definicoes';
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const menu = (page: Page) => page.getByRole('navigation', { name: 'Definições' });

test.describe('Super Admin', () => {
  test('abre na parte da empresa e muda as permissões de uma função', async ({ page }) => {
    const world = newSettingsWorld();
    await startSettings(page, 'super', world);
    await page.goto(BASE);
    await expect(heading(page, 'Pessoas')).toBeVisible();

    await menu(page).getByRole('link', { name: 'Funções e permissões' }).click();
    await page
      .getByRole('navigation', { name: 'Funções' })
      .getByRole('button', { name: 'Contabilista' })
      .click();
    await expect(page).toHaveURL(new RegExp(`f=${functionId('Contabilista')}`));

    await page.getByRole('switch', { name: 'Acesso de administrador' }).click();
    await page.getByRole('radio', { name: 'A minha equipa' }).check({ force: true });
    await page.getByRole('button', { name: /^Colaboradores/ }).click();
    await page.getByRole('switch', { name: /^Ver/ }).first().click();
    expect(world.writes).toEqual([]);

    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Permissões guardadas').first()).toBeVisible();
    const added = world.writes.find(
      write => write.method === 'POST' && write.table === 'admin_group_permissions'
    );
    expect(added?.body).toEqual([
      expect.objectContaining({ module_key: 'employees', scope: 'team' }),
    ]);
    expect(world.writes).toContainEqual({
      method: 'PATCH',
      table: 'admin_groups',
      body: expect.objectContaining({ is_active: true, admin_scope: 'team' }),
    });
  });

  test('permissões por guardar: andar para trás e as ligações do menu perguntam antes', async ({
    page,
  }) => {
    await startSettings(page, 'super');
    await page.goto(`${BASE}/pessoas`);
    await menu(page).getByRole('link', { name: 'Funções e permissões' }).click();
    await page
      .getByRole('navigation', { name: 'Funções' })
      .getByRole('button', { name: 'Contabilista' })
      .click();
    await page.getByRole('switch', { name: 'Acesso de administrador' }).click();
    const warning = page.getByText('Sair sem guardar?');
    const save = page.getByRole('button', { name: 'Guardar', exact: true });

    await page.goBack();
    await expect(warning).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).last().click();
    await expect(page).toHaveURL(new RegExp(`f=${functionId('Contabilista')}`));
    await expect(save).toBeVisible();

    await menu(page).getByRole('link', { name: 'Departamentos' }).click();
    await expect(warning).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).last().click();
    await expect(save).toBeVisible();

    await page.goBack();
    await page.getByRole('button', { name: 'Sair sem guardar' }).click();
    await expect(heading(page, 'Pessoas')).toBeVisible();
  });

  test('trocar de página não volta a pedir o que já foi carregado', async ({ page }) => {
    const world = newSettingsWorld();
    await startSettings(page, 'super', world);
    await page.goto(`${BASE}/pessoas`);
    await expect(page.getByText('Ana Costa')).toBeVisible();
    for (const name of ['Funções e permissões', 'Departamentos', 'Suporte', 'Pessoas']) {
      await menu(page).getByRole('link', { name }).click();
      await expect(heading(page, name)).toBeVisible();
    }
    await expect(page.getByText('Ana Costa')).toBeVisible();

    const before = { ...world.reads };
    world.delay = 3000;
    for (const [name, content] of [
      ['Departamentos', 'Gabriela Pinto'],
      ['Suporte', 'Reembolso de despesas'],
      ['Pessoas', 'Ana Costa'],
    ]) {
      await menu(page).getByRole('link', { name }).click();
      await expect(page.getByRole('main').getByText(content).first()).toBeVisible({ timeout: 800 });
    }
    for (const table of ['job_positions', 'departments', 'support_departments', 'employees']) {
      expect(world.reads[table], table).toBe(before[table]);
    }
  });

  test('os endereços antigos continuam a abrir a página certa', async ({ page }) => {
    await startSettings(page, 'super');
    await page.goto(`${BASE}?tab=suporte`);
    await expect(heading(page, 'Suporte')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${BASE}/suporte$`));
  });
});

test('colaborador só vê a sua conta, mesmo com o endereço de uma página da empresa', async ({
  page,
}) => {
  await startSettings(page, 'colaborador');
  await page.goto(`${BASE}/funcoes`);
  await expect(heading(page, 'Os meus dados')).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Documentos' })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Funções e permissões' })).toHaveCount(0);
});

test('conta só de administração: empresa e segurança, sem as páginas de quem tem ficha', async ({
  page,
}) => {
  await startSettings(page, 'painel');
  await page.goto('/admin/configuracoes');
  await expect(heading(page, 'Pessoas')).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Segurança' })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Horário' })).toHaveCount(0);
});

test('telemóvel: primeiro o menu, depois a página, e volta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startSettings(page, 'super');
  await page.goto(BASE);
  await menu(page).getByRole('link', { name: 'Departamentos' }).click();
  await expect(heading(page, 'Departamentos')).toBeVisible();
  await expect(menu(page)).toBeHidden();
  await page.getByRole('link', { name: 'Definições', exact: true }).click();
  await expect(menu(page)).toBeVisible();
});
