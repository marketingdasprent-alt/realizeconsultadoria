import { expect, test } from '@playwright/test';
import {
  goQueue,
  loginAs,
  newWorld,
  openTicket,
  PEOPLE,
  QUEUE,
  shot,
  startSupportMocks,
  T,
  ticketById,
  type World,
} from './support/ticketsWorld';

// Membro de um departamento em Tickets: vê os seus e os que não têm ninguém, responde (e fica com o
// ticket) e passa a um colega. Ana é dos Recursos Humanos e não é administradora.

test.describe('Tickets (membro do departamento)', () => {
  let world: World;

  test.beforeEach(async ({ page }) => {
    world = newWorld('team');
    // Um ticket com um colega: existe no departamento, mas não é da Ana nem está livre
    Object.assign(ticketById(world, T.ferias), { assignee_user_id: PEOPLE.luis.id });
    await startSupportMocks(page, world);
    await loginAs(page, 'team');
    await page.goto('/colaborador/tickets');
    await expect(page.getByText('Pedido de declaração', { exact: true }).first()).toBeVisible();
  });

  test('uma só lista: «Comigo» e «Sem responsável», com os números certos', async ({ page }) => {
    await expect(page.getByText('2 consigo · 1 sem responsável')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Em aberto\s*3$/ })).toBeVisible();
    const mine = page.getByRole('region', { name: 'Comigo' });
    await expect(mine.getByText('Dúvidas sobre ordenado', { exact: true })).toBeVisible();
    await expect(mine.getByText('Pedido de declaração', { exact: true })).toBeVisible();
    const free = page.getByRole('region', { name: 'Sem responsável' });
    await expect(free.getByText('Subsídio de alimentação', { exact: true })).toBeVisible();
    await expect(page.getByText('Férias do próximo ano')).toHaveCount(0); // com o Luís
    await expect(page.getByText('Erro no recibo de março')).toHaveCount(0); // Financeiro
    await shot(page, 'tickets-membro-lista');
  });

  test('ordena pelo último pedido e guarda a ordem escolhida', async ({ page }) => {
    const days = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
    Object.assign(ticketById(world, T.salario), { created_at: days(6) });
    Object.assign(ticketById(world, T.declaracao), { created_at: days(9) });
    await page.reload();
    const rows = page.getByRole('region', { name: 'Comigo' }).getByRole('listitem');
    // O último pedido fica em cima, mesmo com o outro à espera de resposta
    await expect(rows.first()).toContainText('Dúvidas sobre ordenado');
    await expect(rows.last()).toContainText('Pedido de declaração');
    await shot(page, 'tickets-ordem-recentes');

    const order = page.getByRole('combobox', { name: 'Ordenar por' });
    await expect(order).toHaveText('Mais recentes');
    await order.click();
    await shot(page, 'tickets-ordem-menu');
    await page.getByRole('option', { name: 'Mais antigos' }).click();
    await expect(rows.first()).toContainText('Pedido de declaração');

    await page.reload();
    await expect(order).toHaveText('Mais antigos');
    await expect(rows.first()).toContainText('Pedido de declaração');
  });

  test('o menu tem uma só entrada e a antiga «Suporte» leva ao mesmo sítio', async ({ page }) => {
    const menu = page.getByRole('complementary', { name: 'Menu principal' });
    await expect(menu.getByRole('link', { name: 'Suporte', exact: true })).toHaveCount(0);
    await page.goto(`/colaborador/suporte-equipa?t=${T.declaracao}`);
    await expect(page).toHaveURL(new RegExp(`/colaborador/tickets\\?t=${T.declaracao}$`));
    await expect(page.getByRole('heading', { name: 'Pedido de declaração' })).toBeVisible();
  });

  test('a equipa mostra quem é do departamento e os tickets de cada um', async ({ page }) => {
    const team = page.getByRole('region', { name: 'Equipa de Recursos Humanos' });
    await expect(team.getByRole('listitem').filter({ hasText: 'Ana C. (eu)' })).toContainText('2');
    await expect(team.getByRole('listitem').filter({ hasText: 'Luís N.' })).toContainText('1');
  });

  test('responder a um ticket sem responsável: fica comigo e em curso', async ({ page }) => {
    await openTicket(page, 'Subsídio de alimentação');
    await page.getByPlaceholder(/Responder como Ana Costa/).fill('Vamos tratar disto.');
    await page.getByRole('button', { name: /^Enviar/ }).click();

    await expect(page.getByText('Vamos tratar disto.')).toBeVisible();
    await expect(page.getByText('3 consigo · 0 sem responsável')).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: 'Comigo' })
        .getByText('Subsídio de alimentação', { exact: true })
    ).toBeVisible();
    expect(ticketById(world, T.subsidio)).toMatchObject({
      assignee_user_id: PEOPLE.ana.id,
      status: 'in_progress',
    });
  });

  test('passar um ticket meu a um colega: avisa, fecha e sai da minha lista', async ({ page }) => {
    await openTicket(page, 'Pedido de declaração');
    await shot(page, 'tickets-membro-aberto');
    await page.getByRole('button', { name: 'Passar a um colega' }).click();
    // Só a equipa do departamento: nem o Financeiro nem a administradora
    await expect(page.getByRole('menuitem', { name: /Luís Nunes/ })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /Rui|Sofia/ })).toHaveCount(0);
    await shot(page, 'tickets-membro-passar');
    await page.getByRole('menuitem', { name: /Luís Nunes/ }).click();

    await expect(page.getByText('Ticket passado a Luís Nunes', { exact: true })).toBeVisible();
    await expect(page.getByText('1 consigo · 1 sem responsável')).toBeVisible();
    await expect(page.getByText('Pedido de declaração', { exact: true })).toHaveCount(0);
    const call = world.writes.find(w => w.path === 'rpc/rz_assign_ticket');
    expect(call?.body).toEqual({ p_ticket: T.declaracao, p_user: PEOPLE.luis.id });
    expect(world.events.at(-1)).toMatchObject({
      type: 'assigned',
      from_user: PEOPLE.ana.id,
      to_user: PEOPLE.luis.id,
    });
  });

  test('resolvidos: os que tratei', async ({ page }) => {
    await goQueue(page, QUEUE.resolvidos);
    await expect(page.getByText('Contrato assinado', { exact: true })).toBeVisible();
  });

  test('o ecrã cabe na altura do painel: a página não desliza', async ({ page }) => {
    const extra = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    );
    expect(extra).toBeLessThanOrEqual(1);
  });
});
