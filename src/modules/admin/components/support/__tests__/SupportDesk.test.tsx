import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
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
vi.mock('../SupportTicketDetail', () => ({ SupportTicketDetail: () => <div /> }));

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

const renderDesk = (tickets: SupportTicket[]) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SupportDesk
          tickets={tickets}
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
  it('cabeçalho: à espera · sem responsável · por resolver', () => {
    renderDesk(TICKETS);
    expect(screen.getByTestId('resumo').textContent).toBe(
      '4 à espera · 2 sem responsável · 4 por resolver'
    );
  });

  it('abre em "Meus" quando há tickets meus, com os contadores das quatro filas', () => {
    renderDesk(TICKETS);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    expect(within(nav).getByRole('button', { name: /Meus/ }).getAttribute('aria-current')).toBe(
      'true'
    );
    expect(within(nav).getByRole('button', { name: /Meus/ }).textContent).toContain('1');
    expect(within(nav).getByRole('button', { name: /Sem responsável/ }).textContent).toContain('2');
    expect(within(nav).getByRole('button', { name: /Atribuídos/ }).textContent).toContain('1');
    expect(within(nav).getByRole('button', { name: /Resolvidos/ }).textContent).toContain('1');
    expect(screen.getByText('Assunto 1')).toBeTruthy();
    expect(screen.queryByText('Assunto 3')).toBeNull();
  });

  it('sem tickets meus abre em "Sem responsável"', () => {
    renderDesk(TICKETS.filter(t => t.assignee_user_id !== ME));
    expect(screen.getByText('Assunto 3')).toBeTruthy();
    expect(screen.queryByText('Assunto 2')).toBeNull();
  });

  it('conta de colaborador e de admin da mesma pessoa contam como "Meus"', () => {
    renderDesk([
      ticket('1', { assignee_user_id: ME_WORKER }),
      ticket('2', { assignee_user_id: OTHER }),
      ticket('3'),
    ]);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    expect(within(nav).getByRole('button', { name: /Meus/ }).textContent).toContain('1');
    expect(within(nav).getByRole('button', { name: /Atribuídos/ }).textContent).toContain('1');
    expect(screen.getByText('Assunto 1')).toBeTruthy();
  });

  it('"Equipa · em curso" mostra a carga e filtra por pessoa', () => {
    renderDesk(TICKETS);
    const nav = screen.getByRole('navigation', { name: 'Filas do suporte' });
    fireEvent.click(within(nav).getByRole('button', { name: /Bruno M\./ }));
    expect(screen.getByText('Assunto 2')).toBeTruthy();
    expect(screen.queryByText('Assunto 1')).toBeNull();
  });
});
