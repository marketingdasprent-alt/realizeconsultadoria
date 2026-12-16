import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupportTicket } from '@/hooks/useAdminTickets';
import { SupportDesk } from '../SupportDesk';

const ME = 'u-me';
const ME_WORKER = 'u-me-worker';
const OTHER = 'u-other';

vi.mock('../../../hooks/useSupportConversation', () => ({
  SUPPORT_KEYS: {
    replies: () => ['r'],
    attachments: () => ['a'],
    marks: ['m'],
    events: () => ['e'],
    assignees: () => ['s'],
  },
  useReplyMarks: () => [],
  useSupportRealtime: () => undefined,
  useCurrentUserId: () => ME,
  useMyIdentityIds: () => [ME, ME_WORKER],
}));
vi.mock('@/modules/support/hooks/useSupportPeople', () => ({
  useSupportPeople: () => ({
    nameOf: (id: string | null | undefined) =>
      id === ME ? 'Ana Costa' : id === OTHER ? 'Bruno Matos' : null,
    photoOf: () => null,
  }),
}));
// A equipa dos departamentos (membros adicionados + ficha); cada teste escolhe quem lá está.
const team = vi.hoisted(() => ({ members: [] as string[] }));
vi.mock('@/modules/support/hooks/useSupportTeam', () => ({
  useSupportTeam: () => ({ membersOf: () => team.members }),
}));
vi.mock('../SupportTicketDetail', () => ({
  SupportTicketDetail: ({ readOnly }: { readOnly?: boolean }) => (
    <div data-testid="detalhe" data-readonly={String(!!readOnly)} />
  ),
}));

const ticket = (id: string, over: Partial<SupportTicket> = {}): SupportTicket =>
  ({
    id,
    subject: `Assunto ${id}`,
    message: 'Olá',
    priority: 'medium',
    status: 'open',
    created_at: '2026-10-10T09:00:00Z',
    updated_at: '2026-10-10T09:00:00Z',
    admin_notes: null,
    department_id: 'd1',
    employees: { name: 'Carla', email: 'c@x.pt' },
    companies: { name: 'DASP' },
    assignee_user_id: null,
    ...over,
  }) as SupportTicket;

const renderDesk = (
  tickets: SupportTicket[],
  extra: { ownTickets?: SupportTicket[]; url?: string } = {}
) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[extra.url ?? '/']}>
        <SupportDesk
          tickets={tickets}
          ownTickets={extra.ownTickets}
          isLoading={false}
          refetch={vi.fn()}
          updateTicketStatus={vi.fn()}
          departments={[{ id: 'd1', name: 'Geral' }]}
          renderHeader={summary => <p data-testid="resumo">{summary}</p>}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );

const TICKETS = [
  ticket('1', { assignee_user_id: ME }),
  ticket('2', { assignee_user_id: OTHER }),
  ticket('3'),
  ticket('4'),
  ticket('5', { status: 'resolved', assignee_user_id: ME }),
];

describe('SupportDesk: responsável de cada ticket', () => {
  // A equipa não vaza de um teste para o seguinte, mesmo que uma asserção falhe.
  afterEach(() => {
    team.members = [];
  });

  it('cabeçalho: à espera · sem responsável · por resolver', () => {
    renderDesk(TICKETS);
    expect(screen.getByTestId('resumo').textContent).toBe(
      '4 à espera · 2 sem responsável · 4 por resolver'
    );
  });

  it('abre em "Comigo" quando há tickets meus, com os contadores das quatro filas', () => {
    renderDesk(TICKETS);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    expect(
      within(nav)
        .getByRole('button', { name: /Comigo/ })
        .getAttribute('aria-current')
    ).toBe('true');
    expect(within(nav).getByRole('button', { name: /Comigo/ }).textContent).toContain('1');
    expect(within(nav).getByRole('button', { name: /Sem responsável/ }).textContent).toContain('2');
    expect(within(nav).getByRole('button', { name: /Com outros/ }).textContent).toContain('1');
    expect(within(nav).getByRole('button', { name: /Resolvidos/ }).textContent).toContain('1');
    expect(screen.getByText('Assunto 1')).toBeTruthy();
    expect(screen.queryByText('Assunto 3')).toBeNull();
  });

  it('sem tickets meus abre em "Sem responsável"', () => {
    renderDesk(TICKETS.filter(t => t.assignee_user_id !== ME));
    expect(screen.getByText('Assunto 3')).toBeTruthy();
    expect(screen.queryByText('Assunto 2')).toBeNull();
  });

  it('conta de colaborador e de admin da mesma pessoa contam como "Comigo"', () => {
    renderDesk([
      ticket('1', { assignee_user_id: ME_WORKER }),
      ticket('2', { assignee_user_id: OTHER }),
      ticket('3'),
    ]);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    expect(within(nav).getByRole('button', { name: /Comigo/ }).textContent).toContain('1');
    expect(within(nav).getByRole('button', { name: /Com outros/ }).textContent).toContain('1');
    expect(screen.getByText('Assunto 1')).toBeTruthy();
  });

  it('diz por palavras que tickets se estão a ver, em cada fila e por pessoa', () => {
    renderDesk(TICKETS);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    expect(screen.getByRole('heading', { name: 'Comigo' })).toBeTruthy();
    fireEvent.click(within(nav).getByRole('button', { name: /Sem responsável/ }));
    expect(screen.getByRole('heading', { name: 'Sem responsável' })).toBeTruthy();
    expect(screen.getByText(/ainda sem ninguém/)).toBeTruthy();
    fireEvent.click(within(nav).getByRole('button', { name: /Bruno M\./ }));
    expect(screen.getByRole('heading', { name: 'Com Bruno M.' })).toBeTruthy();
  });

  it('cada linha mostra quem pediu e o início da mensagem; o responsável só quando é outro', () => {
    renderDesk(TICKETS);
    const row = screen.getByText('Assunto 1').closest('button') as HTMLElement;
    expect(within(row).getByText('Carla')).toBeTruthy();
    expect(within(row).getByText('Olá')).toBeTruthy();
    expect(within(row).getByText('À espera da sua resposta')).toBeTruthy();
    expect(within(row).queryByText(/responde$/)).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /Com outros/ })[0]);
    const other = screen.getByText('Assunto 2').closest('button') as HTMLElement;
    expect(within(other).getByText('Bruno M. responde')).toBeTruthy();
    expect(within(other).getByText('À espera de resposta')).toBeTruthy();
  });

  it('cliente da Realize Mail (sem ficha) aparece pelo nome que vem no ticket', () => {
    const semFicha = { employees: null } as unknown as Partial<SupportTicket>;
    renderDesk([ticket('1', { ...semFicha, requester_name: 'Clínica Sol' })]);
    const row = screen.getByText('Assunto 1').closest('button') as HTMLElement;
    expect(within(row).getByText('Clínica Sol')).toBeTruthy();
  });

  it('"Equipa" sem membros mostra quem tem tickets e filtra por pessoa', () => {
    team.members = [];
    renderDesk(TICKETS);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    fireEvent.click(within(nav).getByRole('button', { name: /Bruno M\./ }));
    expect(screen.getByText('Assunto 2')).toBeTruthy();
    expect(screen.queryByText('Assunto 1')).toBeNull();
  });

  it('"Equipa" com membros mostra só os membros, também sem tickets', () => {
    team.members = [OTHER, 'u-thiago'];
    renderDesk(TICKETS);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    // Ana tem tickets mas não é membro do departamento: não aparece
    expect(within(nav).queryByRole('button', { name: /Ana C\./ })).toBeNull();
    expect(within(nav).getByRole('button', { name: /Bruno M\./ }).textContent).toContain('1');
    // Membro sem tickets abertos: aparece mas não se pode filtrar (lista vazia)
    const thiago = within(nav).getByText('…').closest('button') as HTMLButtonElement;
    expect(thiago.disabled).toBe(true);
    expect(thiago.textContent).toContain('0');
  });

  describe('"Pedidos que fiz"', () => {
    // 3 e 5 são do departamento que trato; "x" é um pedido meu a outro departamento.
    const own = [ticket('3'), ticket('x', { department_id: 'd9' }), ticket('5')];
    const nav = () => screen.getByRole('navigation', { name: 'Filas do suporte' });

    it('sem pedidos próprios (fora do Workspace) a fila não existe', () => {
      renderDesk(TICKETS);
      expect(within(nav()).queryByRole('button', { name: /Pedidos que fiz/ })).toBeNull();
    });

    it('lista os pedidos que fiz, resolvidos e de outros departamentos incluídos', () => {
      renderDesk(TICKETS, { ownTickets: own });
      const button = within(nav()).getByRole('button', { name: /Pedidos que fiz/ });
      expect(button.textContent).toContain('3');
      // o de outro departamento não aparece nas filas normais...
      expect(screen.queryByText('Assunto x')).toBeNull();
      fireEvent.click(button);
      // ...só aqui, com os meus que trato
      expect(screen.getByText('Assunto x')).toBeTruthy();
      expect(screen.getByText('Assunto 3')).toBeTruthy();
      expect(screen.getByText('Assunto 5')).toBeTruthy();
      expect(screen.queryByText('Assunto 1')).toBeNull();
    });

    it('um pedido que não trato abre só para leitura; os que trato, não', () => {
      renderDesk(TICKETS, { ownTickets: own, url: '/?t=x' });
      expect(screen.getByTestId('detalhe').getAttribute('data-readonly')).toBe('true');
    });

    it('um ticket que trato nunca fica só para leitura', () => {
      renderDesk(TICKETS, { ownTickets: own, url: '/?t=3' });
      expect(screen.getByTestId('detalhe').getAttribute('data-readonly')).toBe('false');
    });
  });
});
