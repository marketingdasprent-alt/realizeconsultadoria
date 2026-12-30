import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listUnreadTickets, markRead } = vi.hoisted(() => ({
  listUnreadTickets: vi.fn(),
  markRead: vi.fn(),
}));
vi.mock('@/modules/notifications/services/notificationService', () => ({
  notificationService: { listUnreadTickets, markRead },
}));

import { useReadOnOpen } from '../useTicketNotices';

const notice = (id: string, ticket: string) => ({
  id,
  kind: 'ticket',
  title: 'Nova resposta',
  link: `/colaborador/tickets?t=${ticket}`,
  read_at: null,
  created_at: new Date().toISOString(),
});

const open = (ticketId: string | null) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return renderHook(({ id }) => useReadOnOpen(id), { wrapper, initialProps: { id: ticketId } });
};

describe('useReadOnOpen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listUnreadTickets.mockResolvedValue({
      data: [notice('n1', 'a'), notice('n2', 'b')],
      error: null,
    });
    markRead.mockResolvedValue({ error: null });
  });

  it('dá como lidos só os avisos do ticket aberto', async () => {
    const { rerender } = open('a');
    await waitFor(() => expect(markRead).toHaveBeenCalledWith(['n1']));
    rerender({ id: 'b' });
    await waitFor(() => expect(markRead).toHaveBeenCalledWith(['n2']));
    expect(markRead).toHaveBeenCalledTimes(2);
  });

  it('se o servidor recusar, não insiste sem parar', async () => {
    markRead.mockResolvedValue({ error: new Error('recusado') });
    open('a');
    // A recusa faz ir buscar a lista outra vez, onde o aviso continua por ler.
    await waitFor(() => expect(listUnreadTickets).toHaveBeenCalledTimes(2));
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(markRead).toHaveBeenCalledTimes(1);
    expect(listUnreadTickets).toHaveBeenCalledTimes(2);
  });
});
