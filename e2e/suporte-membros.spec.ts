import { expect, test } from '@playwright/test';
import {
  DEPT_FIN,
  DEPT_RH,
  loginAs,
  newWorld,
  PEOPLE,
  shot,
  startSupportMocks,
  type World,
} from './support/ticketsWorld';

// Definições → Departamentos de Suporte → Membros: ver quem está, adicionar e remover.

test.describe('Suporte: membros de um departamento', () => {
  let world: World;

  test.beforeEach(async ({ page }) => {
    world = newWorld('admin');
    await startSupportMocks(page, world);
    await loginAs(page, 'admin');
    await page.goto('/admin/configuracoes');
    await page.getByRole('tab', { name: 'Suporte' }).click();
  });

  test('departamento vazio: sugere quem o tem na ficha, adiciona e remove', async ({ page }) => {
    await page.getByRole('button', { name: 'Membros de Recursos Humanos' }).click();
    await expect(page.getByText('Recursos Humanos ainda não tem membros')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Sugestões' })).toBeVisible();
    await shot(page, 'membros-vazio');

    await page.getByRole('button', { name: 'Adicionar todos (2)' }).click();
    const list = page.getByRole('list', { name: 'Membros de Recursos Humanos' });
    await expect(list.getByRole('listitem')).toHaveCount(2);
    // Os emails ligados à pessoa aparecem logo; escolhe-se o que recebe os avisos
    await expect(list.getByText('Sem email de notificação')).toHaveCount(2);
    await page.getByRole('button', { name: 'Escolher email de Ana Costa' }).click();
    await expect(page.getByRole('button', { name: /^ana\.costa@empresa-a\.pt/ })).toBeVisible();
    await shot(page, 'membros-escolher-email');
    await page.getByRole('button', { name: /^rh@empresa-a\.pt/ }).click();
    await expect(list.getByText('Avisos para rh@empresa-a.pt')).toBeVisible();
    expect(world.memberEmails).toEqual([
      expect.objectContaining({ user_id: PEOPLE.ana.id, email: 'rh@empresa-a.pt' }),
    ]);
    await shot(page, 'membros-com-pessoas');

    await page.getByRole('button', { name: 'Remover Sofia Pires' }).click();
    await expect(list.getByRole('listitem')).toHaveCount(1);
    expect(world.members).toEqual([
      expect.objectContaining({ support_department_id: DEPT_RH, user_id: PEOPLE.ana.id }),
    ]);
  });

  test('quem entra pela ficha aparece e também se pode remover', async ({ page }) => {
    await page.getByRole('button', { name: 'Membros de Financeiro' }).click();
    const list = page.getByRole('list', { name: 'Membros de Financeiro' });
    await expect(list.getByText('Rui Matos')).toBeVisible();
    await expect(list.getByText(/entra pela ficha: Financeiro/)).toBeVisible();

    await page.getByRole('button', { name: 'Remover Rui Matos' }).click();
    await shot(page, 'membros-confirmar');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remover' }).click();
    await expect(page.getByText('Financeiro ainda não tem membros')).toBeVisible();
    expect(world.links.filter(l => l.support_department_id === DEPT_FIN)).toEqual([]);
  });
});
