import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';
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
  useMyIdentityIds: () => ({
    myIds: identity.ids,
    isLoading: false,
    refetch: identity.refetch,
  }),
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
  SupportTicketDetail: ({
    onAssign,
  }: {
    onAssign: (person: { id: string; name: string } | null) => void;
  }) => (
    <div data-testid="detalhe">
      <button onClick={() => onAssign({ id: 'u-other', name: 'Bruno Matos' })}>
        passar ao Bruno
      </button>
      <button onClick={() => onAssign({ id: 'u-me', name: 'Ana Costa' })}>ficar comigo</button>
      <button onClick={() => onAssign(null)}>tirar</button>
    </div>
  ),
}));
const identity = vi.hoisted(() => ({
  ids: ['u-me', 'u-me-worker'] as string[],
  refetch: vi.fn(),
}));
const { assign, toast } = vi.hoisted(() => ({
  assign: vi.fn().mockResolvedValue({ error: null }),
  toast: vi.fn(),
}));
vi.mock('../../../services/supportAdminService', () => ({ supportAdminService: { assign } }));
vi.mock('@/hooks/use-toast', () => ({ toast }));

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

const Where = () => <output data-testid="onde">{useLocation().search}</output>;
const renderDesk = (
  tickets: SupportTicket[],
  extra: { url?: string; isError?: boolean; refetch?: () => void } = {}
) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[extra.url ?? '/']}>
        <SupportDesk
          tickets={tickets}
          isLoading={false}
          isError={extra.isError}
          refetch={extra.refetch ?? vi.fn()}
          updateTicketStatus={vi.fn()}
          departments={[{ id: 'd1', name: 'Geral' }]}
          renderHeader={summary => <p data-testid="resumo">{summary}</p>}
        />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );

const TICKETS = [
  ticket('1', { assignee_user_id: ME }),
  ticket('2', { assignee_user_id: OTHER }),
  ticket('3'),
  ticket('4'),
  ticket('5', { status: 'resolved', assignee_user_id: ME }),
  ticket('6', { status: 'resolved', assignee_user_id: OTHER }),
];
const nav = () => screen.getByRole('navigation', { name: 'Filas de tickets' });
const queue = (name: RegExp) => within(nav()).getByRole('button', { name });

describe('SupportDesk: os meus tickets e os que ninguém tem', () => {
  // A equipa não vaza de um teste para o seguinte, mesmo que uma asserção falhe.
  afterEach(() => {
    team.members = [];
    assign.mockClear();
    toast.mockClear();
    window.localStorage.clear();
  });

  it('ordena pelo último pedido e ignora uma ordem guardada que não existe', () => {
    window.localStorage.setItem('rz-support-sort', 'inventada');
    renderDesk([
      ticket('velho', { created_at: '2026-10-01T09:00:00Z' }),
      ticket('novo', { created_at: '2026-10-12T09:00:00Z' }),
    ]);
    const order = screen.getAllByText(/^Assunto/).map(el => el.textContent);
    expect(order).toEqual(['Assunto novo', 'Assunto velho']);
    expect(screen.getAllByText(/^Pedido há/)).toHaveLength(2);
  });

  it('respeita a ordem guardada: em mais urgentes mostra a última mensagem', () => {
    window.localStorage.setItem('rz-support-sort', 'urgency');
    renderDesk([
      ticket('baixo', { priority: 'low', created_at: '2026-10-12T09:00:00Z' }),
      ticket('urgente', { priority: 'urgent', created_at: '2026-10-01T09:00:00Z' }),
    ]);
    const order = screen.getAllByText(/^Assunto/).map(el => el.textContent);
    expect(order).toEqual(['Assunto urgente', 'Assunto baixo']);
    expect(screen.queryByText(/^Pedido há/)).toBeNull();
  });

  it('o número da fila, o resumo e a lista dizem o mesmo', () => {
    renderDesk(TICKETS);
    expect(screen.getByTestId('resumo').textContent).toBe('1 consigo · 2 sem responsável');
    expect(queue(/Em aberto/).textContent).toContain('3');
    expect(screen.getAllByText(/^Assunto/)).toHaveLength(3);
  });

  it('em aberto junta os meus e os sem responsável numa só lista, sem os de colegas', () => {
    renderDesk(TICKETS);
    expect(queue(/Em aberto/).getAttribute('aria-current')).toBe('true');
    const mine = screen.getByRole('region', { name: 'Comigo' });
    expect(within(mine).getByText('Assunto 1')).toBeTruthy();
    const free = screen.getByRole('region', { name: 'Sem responsável' });
    expect(within(free).getByText('Assunto 3')).toBeTruthy();
    expect(within(free).getByText(/Quem responder fica com o ticket/)).toBeTruthy();
    expect(screen.queryByText('Assunto 2')).toBeNull();
  });

  it('já não há filas separadas para sem responsável, com outros e pedidos que fiz', () => {
    renderDesk(TICKETS);
    expect(within(nav()).getAllByRole('button')).toHaveLength(2);
  });

  it('resolvidos: os meus, não os de colegas', () => {
    renderDesk(TICKETS);
    fireEvent.click(queue(/Resolvidos/));
    expect(screen.getByText('Assunto 5')).toBeTruthy();
    expect(screen.queryByText('Assunto 6')).toBeNull();
  });

  it('conta de colaborador e de admin da mesma pessoa contam como "Comigo"', () => {
    renderDesk([ticket('1', { assignee_user_id: ME_WORKER })]);
    expect(
      within(screen.getByRole('region', { name: 'Comigo' })).getByText('Assunto 1')
    ).toBeTruthy();
  });

  it('o ticket de quem saiu da equipa aparece para alguém lhe pegar', () => {
    team.members = [ME];
    renderDesk(TICKETS);
    const left = screen.getByRole('region', { name: 'De quem saiu da equipa' });
    expect(within(left).getByText('Assunto 2')).toBeTruthy();
    expect(within(left).getByText('Bruno M. responde')).toBeTruthy();
  });

  it('com ?q= (tickets de um cliente) procura em todos; limpar volta à fila', () => {
    renderDesk(TICKETS, { url: '/?q=assunto' });
    expect(screen.getByText('Assunto 2')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    expect(screen.queryByText('Assunto 2')).toBeNull();
    expect(queue(/Em aberto/).getAttribute('aria-current')).toBe('true');
  });

  it('cada linha mostra quem pediu, o início da mensagem e de quem é a vez', () => {
    renderDesk(TICKETS);
    const row = screen.getByText('Assunto 1').closest('button') as HTMLElement;
    expect(within(row).getByText('Carla')).toBeTruthy();
    expect(within(row).getByText('Olá')).toBeTruthy();
    expect(within(row).getByText('À espera da sua resposta')).toBeTruthy();
  });

  it('cliente da Realize Mail (sem ficha) aparece pelo nome que vem no ticket', () => {
    const semFicha = { employees: null } as unknown as Partial<SupportTicket>;
    renderDesk([ticket('1', { ...semFicha, requester_name: 'Clínica Sol' })]);
    const row = screen.getByText('Assunto 1').closest('button') as HTMLElement;
    expect(within(row).getByText('Clínica Sol')).toBeTruthy();
  });

  it('a equipa mostra os membros e os tickets de cada um, só para consulta', () => {
    team.members = [ME, OTHER, 'u-thiago'];
    renderDesk(TICKETS);
    const group = screen.getByRole('region', { name: 'Equipa de Geral' });
    const people = within(group).getAllByRole('listitem');
    expect(people.map(item => item.textContent)).toEqual([
      expect.stringContaining('Ana C. (eu)1'),
      expect.stringContaining('Bruno M.1'),
      expect.stringContaining('…0'),
    ]);
    expect(within(group).queryByRole('button')).toBeNull();
  });

  it('passar a um colega avisa, fecha o ticket e tira-o de "Comigo"', async () => {
    renderDesk(TICKETS, { url: '/?t=1' });
    fireEvent.click(screen.getByRole('button', { name: 'passar ao Bruno' }));
    await waitFor(() => expect(screen.queryByTestId('detalhe')).toBeNull());
    expect(assign).toHaveBeenCalledWith('1', OTHER);
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Ticket passado a Bruno Matos' })
    );
  });

  it('ficar eu com o ticket, ou tirar o responsável, deixa-o aberto', async () => {
    renderDesk(TICKETS, { url: '/?t=3' });
    fireEvent.click(screen.getByRole('button', { name: 'ficar comigo' }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'O ticket ficou consigo' })
      )
    );
    expect(screen.getByTestId('detalhe')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'tirar' }));
    await waitFor(() => expect(assign).toHaveBeenLastCalledWith('3', null));
    expect(screen.getByTestId('detalhe')).toBeTruthy();
  });

  it('se não carregou diz que falhou e deixa tentar de novo, em vez de "não há tickets"', () => {
    const refetch = vi.fn();
    renderDesk([], { isError: true, refetch });
    expect(screen.getByText('Não foi possível carregar os tickets.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('se não se sabe quem é a pessoa, não fica a carregar para sempre', () => {
    identity.ids = [];
    renderDesk(TICKETS);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(identity.refetch).toHaveBeenCalled();
    identity.ids = [ME, ME_WORKER];
  });

  it('abrir um ticket não perde a pesquisa do endereço', () => {
    renderDesk(TICKETS, { url: '/?q=assunto' });
    fireEvent.click(screen.getByText('Assunto 2'));
    expect(screen.getByTestId('onde').textContent).toBe('?q=assunto&t=2');
  });

  it('sem tickets em aberto diz isso mesmo', () => {
    renderDesk([]);
    expect(screen.getByText('Não há tickets em aberto para si.')).toBeTruthy();
  });
});
