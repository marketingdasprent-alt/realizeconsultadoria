import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Apagar vários emails seguidos e depressa, com a lista a atualizar-se a meio (60 s, voltar à
// janela, chegou email novo): os que ainda estão a ir para o lixo não podem voltar a aparecer.
const { list, trash } = vi.hoisted(() => ({ list: vi.fn(), trash: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ isPreview: false, user: { userId: 'u1' } }),
}));
vi.mock('../../services/mailService', async importOriginal => ({
  ...(await importOriginal<typeof import('../../services/mailService')>()),
  mailService: { list, trash, setRead: vi.fn(), setStarred: vi.fn() },
}));
vi.mock('../../lib/offlineMail', async importOriginal => ({
  ...(await importOriginal<typeof import('../../lib/offlineMail')>()),
  offlineMailActive: () => false,
}));

import { resetRemovals } from '../../lib/pendingRemovals';
import { useMailChanges } from '../useMailChanges';
import { useMailbox } from '../useMailbox';
import type { MailAccount, MailSummary } from '../../types';

const ACCOUNT = { id: 'a1', status: 'active' } as MailAccount;
const summary = (id: string, minute: number): MailSummary => ({
  id,
  accountId: 'a1',
  threadId: null,
  from: { name: 'Cliente', email: 'c@exemplo.pt' },
  to: [],
  subject: `Email ${id}`,
  snippet: '',
  date: `2026-12-22T09:${String(minute).padStart(2, '0')}:00.000Z`,
  unread: false,
  starred: false,
  hasAttachments: false,
});
const INBOX = ['1', '2', '3', '4', '5'].map((id, i) => summary(id, 50 - i));
/** O que o servidor tem na Entrada agora. */
let server: MailSummary[] = INBOX;
const listCall = () =>
  Promise.resolve({
    data: { messages: server, nextPageToken: null, allFolders: null },
    error: null,
  });

/** Pedidos de lixo que esperam pela resposta do servidor. */
const pending = new Map<string, (ok: boolean) => void>();

const setup = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return renderHook(
    () => ({
      box: useMailbox([ACCOUNT], 'a1', 'inbox', ''),
      apply: useMailChanges('inbox'),
    }),
    { wrapper }
  );
};
const shown = (box: { messages: MailSummary[] }) => box.messages.map(m => m.id);

beforeEach(() => {
  resetRemovals();
  localStorage.clear();
  server = INBOX;
  pending.clear();
  list.mockReset().mockImplementation(listCall);
  trash.mockReset().mockImplementation(
    (_account: string, id: string) =>
      new Promise(resolve =>
        pending.set(id, ok => {
          if (ok) server = server.filter(m => m.id !== id);
          resolve({ error: ok ? null : { code: 'provider_error', message: 'falhou' } });
        })
      )
  );
});
afterEach(() => resetRemovals());

describe('Apagar vários seguidos', () => {
  it('a lista atualiza-se a meio e os que estão a ir para o lixo não voltam', async () => {
    const { result } = setup();
    await waitFor(() => expect(shown(result.current.box)).toEqual(['1', '2', '3', '4', '5']));

    // Três cliques rápidos no Lixo: saem já da lista
    let done: Promise<unknown>[] = [];
    act(() => {
      done = ['1', '2', '3'].map(id => result.current.apply([summary(id, 0)], 'trash'));
    });
    await waitFor(() => expect(shown(result.current.box)).toEqual(['4', '5']));

    // O 1 já foi; o servidor ainda tem o 2 e o 3 e a lista atualiza-se (ex.: voltar à janela)
    await act(async () => pending.get('1')!(true));
    await act(async () => void (await result.current.box.refetch()));
    expect(server.map(m => m.id)).toEqual(['2', '3', '4', '5']);
    expect(shown(result.current.box)).toEqual(['4', '5']);

    // Os outros terminam: no fim da série, a lista vem direta do fornecedor
    await act(async () => {
      pending.get('2')!(true);
      pending.get('3')!(true);
      await Promise.all(done);
    });
    await waitFor(() => expect(list.mock.calls.at(-1)?.[6]).toBe(true));
    expect(shown(result.current.box)).toEqual(['4', '5']);
  });

  it('o que o servidor não conseguiu apagar volta a aparecer', async () => {
    const { result } = setup();
    await waitFor(() => expect(shown(result.current.box)).toHaveLength(5));
    let done: Promise<unknown>[] = [];
    act(() => {
      done = ['1', '2'].map(id => result.current.apply([summary(id, 0)], 'trash'));
    });
    await waitFor(() => expect(shown(result.current.box)).toEqual(['3', '4', '5']));
    await act(async () => {
      pending.get('1')!(true);
      pending.get('2')!(false);
      await Promise.all(done);
    });
    await waitFor(() => expect(shown(result.current.box)).toEqual(['2', '3', '4', '5']));
  });
});
