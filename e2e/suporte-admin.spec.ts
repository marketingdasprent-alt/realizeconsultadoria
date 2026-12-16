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

// Admin em /admin/suporte: filas, responsável por ticket, "Passar a…" e atribuição ao responder.
// Critérios 1 a 5 de planos/tickets-responsavel.md.

const entrar = async (page: import('@playwright/test').Page, world: World) => {
  await startSupportMocks(page, world);
  await loginAs(page, 'admin');
  await page.goto('/admin/suporte');
  await expect(page.getByRole('navigation', { name: 'Filas do suporte' })).toBeVisible();
};

test.describe('Suporte (admin)', () => {
  test('cabeçalho e filas com contadores', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await expect(page.getByText('4 à espera · 2 sem responsável · 5 por resolver')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Meus\s*0$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Sem responsável\s*2$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Atribuídos\s*3$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Resolvidos\s*1$/ })).toBeVisible();
    const equipa = page.getByRole('navigation', { name: 'Filas do suporte' });
    await expect(equipa.getByText('Equipa', { exact: true })).toBeVisible();
    await expect(equipa.getByText(/Clique num nome para ver só os tickets dele/)).toBeVisible();
    await shot(page, 'depois-admin-lista');
  });

  test('«Equipa» mostra só quem pertence aos departamentos (membros), com os tickets abertos', async ({
    page,
  }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    const equipa = page.getByRole('navigation', { name: 'Filas do suporte' });
    await expect(equipa.getByRole('button', { name: /Ana C\.\s*2/ })).toBeVisible();
    await expect(equipa.getByRole('button', { name: /Rui M\.\s*1/ })).toBeVisible();
    // Sofia é admin mas não é membro de nenhum departamento: não faz parte da equipa
    await expect(equipa.getByRole('button', { name: /Sofia/ })).toHaveCount(0);
  });

  test('tudo numa só aba: Tickets abre no Suporte, com «Novo pedido» e «Pedidos que fiz» dentro do desk', async ({
    page,
  }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await page.goto('/colaborador/tickets');
    await expect(page).toHaveURL(/\/admin\/suporte$/);
    await expect(page.getByRole('tab', { name: 'Os meus tickets' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Os meus pedidos' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Meus\s*\d/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Pedidos que fiz\s*\d/ })).toBeVisible();
    await shot(page, 'depois-tickets-sem-aba');

    await page.getByRole('button', { name: 'Novo pedido' }).click();
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
    await shot(page, 'depois-novo-pedido-no-desk');
  });

  test('o desk cabe na altura do painel: a página não desliza', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    const overflow = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('.rz-scroll')).map(el => ({
        cls: el.className.slice(0, 40),
        extra: el.scrollHeight - el.clientHeight,
      }));
      rows.push({
        cls: 'documento',
        extra: document.documentElement.scrollHeight - window.innerHeight,
      });
      return rows;
    });
    expect(overflow.filter(r => r.extra > 1)).toEqual([]);
    await shot(page, 'depois-desk-sem-scroll');
  });

  test('«Pedir ajuda» (?novo=1) abre o pedido novo e não atira para o Suporte', async ({
    page,
  }) => {
    const world = newWorld('admin');
    await startSupportMocks(page, world);
    await loginAs(page, 'admin');
    await page.goto('/colaborador/tickets?novo=1');
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/colaborador\/tickets$/);
    await expect(page.getByRole('dialog').getByText('Novo pedido')).toBeVisible();
    await expect(page.getByText('Voltar ao Suporte')).toBeVisible();
  });

  test('a fila "Sem responsável" só mostra tickets sem responsável', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await goQueue(page, QUEUE.semResponsavel);
    await expect(page.getByText('Subsídio de alimentação', { exact: true })).toBeVisible();
    await expect(page.getByText('Férias do próximo ano', { exact: true })).toBeVisible();
    await expect(page.getByText('Pedido de declaração', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Erro no recibo de março', { exact: true })).toHaveCount(0);
  });

  test('a lista mostra quem responde ou "Sem responsável"', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await page.getByRole('button', { name: /^Atribuídos/ }).click();
    await expect(page.getByText('Ana C. responde').first()).toBeVisible();
    await expect(page.getByText('Rui M. responde').first()).toBeVisible();
    await goQueue(page, QUEUE.semResponsavel);
    await expect(page.getByText('Sem responsável', { exact: true }).first()).toBeVisible();
  });

  test('conversa: responsável, "Passar a…", espera e linha de sistema', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await openTicket(page, 'Pedido de declaração', QUEUE.atribuidos);
    await expect(page.getByText(/Responsável:?\s*Ana Costa/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Passar a/ })).toBeVisible();
    await expect(page.getByText(/À espera de Ana/)).toBeVisible();
    await expect(page.getByPlaceholder(/Responder como Sofia Pires/)).toBeVisible();

    await openTicket(page, 'Dúvidas sobre ordenado', QUEUE.atribuidos);
    await expect(page.getByText(/Ticket atribuído a Ana Costa por Sofia/)).toBeVisible();
    await expect(page.getByText(/À espera do colaborador/).first()).toBeVisible();
    await shot(page, 'depois-admin-conversa');
  });

  test('"Passar a…" só oferece quem pode tratar o departamento', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await openTicket(page, 'Pedido de declaração', QUEUE.atribuidos); // Recursos Humanos
    await page.getByRole('button', { name: /Passar a/ }).click();
    await expect(page.getByRole('menuitem', { name: /Sofia Pires/ })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /Ana Costa/ })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /Rui/ })).toHaveCount(0); // equipa do Financeiro
  });

  test('atribuir um ticket sem responsável regista o evento e muda a fila', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await openTicket(page, 'Subsídio de alimentação', QUEUE.semResponsavel);
    await expect(page.getByText(/Sem responsável/).first()).toBeVisible();
    await page
      .getByRole('button', { name: /Passar a|Atribuir/ })
      .first()
      .click();
    await page.getByRole('menuitem', { name: /Ana Costa/ }).click();

    await expect(page.getByText(/Responsável:?\s*Ana Costa/)).toBeVisible();
    await expect(page.getByText(/Ticket atribuído a Ana Costa por Sofia/).first()).toBeVisible();

    const call = world.writes.find(w => w.path === 'rpc/rz_assign_ticket');
    expect(call?.body).toEqual({ p_ticket: T.subsidio, p_user: PEOPLE.ana.id });
    expect(ticketById(world, T.subsidio).assignee_user_id).toBe(PEOPLE.ana.id);
    expect(world.events.at(-1)).toMatchObject({
      type: 'assigned',
      to_user: PEOPLE.ana.id,
      actor_id: PEOPLE.sofia.id,
    });
    await expect(page.getByText('4 à espera · 1 sem responsável · 5 por resolver')).toBeVisible();
  });

  test('passar um ticket a outra pessoa guarda quem passou', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await openTicket(page, 'Pedido de declaração', QUEUE.atribuidos);
    await page.getByRole('button', { name: /Passar a/ }).click();
    await page.getByRole('menuitem', { name: /Sofia Pires/ }).click();

    await expect(page.getByText(/Responsável:?\s*Sofia Pires/)).toBeVisible();
    expect(ticketById(world, T.declaracao).assignee_user_id).toBe(PEOPLE.sofia.id);
    expect(world.events.at(-1)).toMatchObject({
      type: 'assigned',
      from_user: PEOPLE.ana.id,
      to_user: PEOPLE.sofia.id,
    });
  });

  test('responder a um ticket sem responsável fica-se com ele', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await openTicket(page, 'Férias do próximo ano', QUEUE.semResponsavel);
    await expect(ticketById(world, T.ferias).assignee_user_id).toBeNull();
    await page.getByPlaceholder(/Responder como Sofia Pires/).fill('Já tratamos das suas férias.');
    await page.getByRole('button', { name: /^Enviar/ }).click();

    await expect(page.getByText('Já tratamos das suas férias.')).toBeVisible();
    await expect(page.getByText(/Responsável:?\s*Sofia Pires/)).toBeVisible();
    expect(ticketById(world, T.ferias).assignee_user_id).toBe(PEOPLE.sofia.id);
    await expect(page.getByRole('button', { name: /^Meus\s*1$/ })).toBeVisible();
  });

  test('responder a um ticket de outra pessoa não lhe tira o responsável', async ({ page }) => {
    const world = newWorld('admin');
    await entrar(page, world);

    await openTicket(page, 'Pedido de declaração', QUEUE.atribuidos);
    await page.getByPlaceholder(/Responder como/).fill('Pedido recebido.');
    await page.getByRole('button', { name: /^Enviar/ }).click();

    await expect(page.getByText('Pedido recebido.')).toBeVisible();
    expect(ticketById(world, T.declaracao).assignee_user_id).toBe(PEOPLE.ana.id);
  });
});
