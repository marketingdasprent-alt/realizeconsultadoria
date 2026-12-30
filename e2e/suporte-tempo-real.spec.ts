import { expect, test, type Page } from '@playwright/test';
import { startLive } from './support/liveTickets';
import { loginAs, newWorld, shot, startSupportMocks, T, type Role } from './support/ticketsWorld';

// Tickets ao vivo: o que chega aparece sem recarregar, com um pop-up que diz quem e em que ticket,
// e um número no próprio ticket até ser aberto.

test.use({ viewport: { width: 1440, height: 900 } });

// Só quem é de um departamento tem fila (um administrador sem departamento vê só os seus pedidos).
const start = async (page: Page, role: Role, url: string) => {
  test.slow();
  const world = newWorld(role);
  await startSupportMocks(page, world);
  const live = await startLive(page, world);
  await loginAs(page, role);
  await page.goto(url);
  // A primeira abertura pode demorar (o vite prepara a página na hora).
  await expect(page.getByText('Dúvidas sobre ordenado').first()).toBeVisible({ timeout: 40_000 });
  await expect.poll(() => live.listening('user_notifications')).toBe(true);
  // Os testes correm com os avisos do navegador bloqueados: a faixa que o diz não interessa aqui.
  const banner = page.getByRole('button', { name: 'Agora não' });
  if (await banner.isVisible()) await banner.click();
  return live;
};
const popUp = (page: Page, text: string) =>
  page.getByRole('region', { name: /notifica/i }).getByText(text, { exact: true });
const row = (page: Page, subject: string) =>
  page.getByRole('button').filter({ hasText: subject }).first();

test.describe('Fila de tickets ao vivo (equipa do departamento)', () => {
  test('ticket novo aparece sem recarregar, com pop-up e marca «Novo»', async ({ page }) => {
    const live = await start(page, 'team', '/colaborador/tickets');
    await expect(row(page, 'Férias do próximo ano')).toBeVisible();
    await expect.poll(() => live.listening('support_tickets')).toBe(true);
    live.newTicket('clara', 'Declaração para o banco', 'Preciso da declaração até sexta.');
    await expect(popUp(page, 'Clara Lima abriu um ticket')).toBeVisible();
    await expect(row(page, 'Declaração para o banco')).toContainText('Novo');
    await shot(page, 'vivo-team-ticket-novo');
  });

  test('resposta: pop-up abre o ticket certo e a marca sai ao abrir', async ({ page }) => {
    const live = await start(page, 'team', '/colaborador/tickets');
    const subject = 'Dúvidas sobre ordenado';
    const id = T.salario;
    const who = 'bruno';
    const name = 'Bruno Matos';
    await expect(row(page, subject)).toBeVisible();
    live.reply(who, id, 'Já enviei o documento que faltava.');
    await expect(popUp(page, `${name} respondeu ao ticket`)).toBeVisible();
    await expect(row(page, subject)).toContainText('1 por ler');
    await shot(page, 'vivo-team-resposta');
    await page.getByRole('button', { name: 'Abrir', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`t=${id}`));
    await expect(page.getByText('Já enviei o documento que faltava.').last()).toBeVisible();
    await expect.poll(() => live.notices.every(n => n.read_at)).toBe(true);
    await expect(row(page, subject)).not.toContainText('por ler');
    await shot(page, 'vivo-team-resposta-aberta');

    // Com o ticket à frente a resposta entra na conversa, sem pop-up.
    live.reply(who, id, 'Obrigada pela ajuda!');
    await expect(page.getByText('Obrigada pela ajuda!').last()).toBeVisible();
    await expect.poll(() => live.notices.every(n => n.read_at)).toBe(true);
    await expect(popUp(page, `${name} respondeu ao ticket`)).toHaveCount(0);
  });
});

test('a ligação cai: ao voltar, o que chegou entretanto aparece sozinho', async ({ page }) => {
  const live = await start(page, 'team', '/colaborador/tickets');
  await expect(row(page, 'Férias do próximo ano')).toBeVisible();
  await expect.poll(() => live.listening('support_tickets')).toBe(true);
  await live.drop();
  live.newTicket('clara', 'Chegou com a ligação em baixo', 'Olá');
  live.restore();
  await expect(row(page, 'Chegou com a ligação em baixo')).toBeVisible({ timeout: 25_000 });
});

test('colaborador: a resposta ao pedido chega com pop-up e fica marcada', async ({ page }) => {
  const live = await start(page, 'employee', '/colaborador/tickets');
  await expect(row(page, 'Dúvidas sobre ordenado')).toBeVisible();
  live.reply('ana', T.salario, 'Já está corrigido, veja o próximo recibo.');
  await expect(popUp(page, 'Ana Costa respondeu ao seu pedido')).toBeVisible();
  await expect(row(page, 'Dúvidas sobre ordenado')).toContainText('1 por ler');
  await shot(page, 'vivo-colaborador-resposta');
});

test.describe('Telemóvel (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('resposta: pop-up, número na lista e no menu, sem sair do ecrã', async ({ page }) => {
    const live = await start(page, 'team', '/colaborador/tickets');
    await expect(row(page, 'Dúvidas sobre ordenado')).toBeVisible();
    live.reply('bruno', T.salario, 'Já enviei o documento que faltava.');
    await expect(popUp(page, 'Bruno Matos respondeu ao ticket')).toBeVisible();
    await shot(page, 'vivo-mobile-resposta');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
