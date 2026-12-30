import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { toast, dismiss, people, desk } = vi.hoisted(() => {
  const dismiss = vi.fn();
  return { dismiss, toast: vi.fn(() => ({ dismiss })), people: vi.fn(), desk: vi.fn() };
});
vi.mock('@/hooks/use-toast', () => ({ toast }));
vi.mock('../../services/supportService', () => ({ supportService: { people } }));
vi.mock('../../hooks/useSupportDesk', () => ({
  DESK_TICKETS_KEY: ['support', 'desk'],
  fetchDeskTickets: desk,
}));

import { resetSessionMemory } from '@/lib/session-memory';
import { announceTicketNotice } from '../announceTicketNotice';

const notice = {
  id: 'n1',
  title: 'Nova resposta num ticket',
  body: 'Recibo de março',
  link: '/admin/suporte?t=t1',
  actor_id: 'u1',
  read_at: null,
};
const shown = () =>
  (toast.mock.calls as unknown as [{ description: ReactNode; action: ReactElement }][])[0][0];
const renderToast = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>{shown().description}</QueryClientProvider>
  );

describe('announceTicketNotice', () => {
  beforeEach(() => {
    toast.mockClear();
    people.mockResolvedValue({ data: [{ user_id: 'u1', name: 'Bruno Matos', avatar_path: null }] });
    desk.mockResolvedValue([]);
  });
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('diz quem respondeu e em que ticket, e «Abrir» leva lá', async () => {
    const open = vi.fn();
    await announceTicketNotice(new QueryClient(), notice, open);
    renderToast();
    expect(screen.getByText('Bruno Matos respondeu ao ticket')).toBeInTheDocument();
    expect(screen.getByText('Recibo de março')).toBeInTheDocument();
    shown().action.props.onClick();
    expect(open).toHaveBeenCalledWith(notice);
    expect(dismiss).toHaveBeenCalled();
  });

  it('quem não tem conta: usa o nome que vem no ticket', async () => {
    desk.mockResolvedValue([{ id: 't1', employees: null, requester_name: 'Vera Reis' }]);
    await announceTicketNotice(new QueryClient(), { ...notice, actor_id: null }, vi.fn());
    renderToast();
    expect(screen.getByText('Vera Reis respondeu ao ticket')).toBeInTheDocument();
  });

  it('sem conseguir saber o nome, avisa na mesma', async () => {
    people.mockRejectedValue(new Error('rede'));
    desk.mockRejectedValue(new Error('rede'));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await announceTicketNotice(qc, notice, vi.fn());
    renderToast();
    expect(screen.getByText('Nova resposta num ticket')).toBeInTheDocument();
  });

  it('se a sessão acabar enquanto procura o nome, não mostra o aviso', async () => {
    people.mockImplementation(async () => {
      resetSessionMemory();
      return { data: [{ user_id: 'u1', name: 'Bruno Matos', avatar_path: null }] };
    });
    await announceTicketNotice(new QueryClient(), notice, vi.fn());
    expect(toast).not.toHaveBeenCalled();
  });

  it('com o ticket aberto não há pop-up, mas os ecrãs atualizam-se', async () => {
    window.history.replaceState(null, '', '/admin/suporte?t=t1');
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, 'invalidateQueries');
    await announceTicketNotice(qc, notice, vi.fn());
    expect(toast).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['support', 'desk'] });
  });
});
