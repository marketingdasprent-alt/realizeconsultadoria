import React from 'react';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MailMessage, MailSummary } from '../../types';

const { invoke, readOfflineMessage, keepOfflineMessage } = vi.hoisted(() => ({
  invoke: vi.fn(),
  readOfflineMessage: vi.fn(),
  keepOfflineMessage: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ isPreview: false, mailOnly: false, user: { userId: 'qa-user' } }),
}));
vi.mock('../../lib/demoStore', () => ({ useDemoMail: () => ({ mails: [] }) }));
vi.mock('../../lib/offlineMail', async importOriginal => ({
  ...(await importOriginal<typeof import('../../lib/offlineMail')>()),
  offlineMailActive: () => true,
  readOfflineMessage,
  keepOfflineMessage,
}));

import { useMailMessage } from '../useMailbox';
import { hasMissingInlineImages } from '../../lib/offlineMail';

const summary: MailSummary = {
  id: 'qa-message',
  accountId: 'qa-account',
  threadId: null,
  from: { name: 'Teste fictício', email: 'qa@example.invalid' },
  to: [],
  subject: 'Teste fictício',
  snippet: 'Resumo fictício',
  date: '2026-12-23T14:40:00Z',
  unread: false,
  starred: false,
  hasAttachments: true,
};

/** Cópia guardada antes da correção: assinatura em branco no corpo e como anexo. */
const oldCopy = {
  ...summary,
  html: '<p>Com os melhores cumprimentos,</p><img src="cid:sig1.abc@realize">',
  text: 'Com os melhores cumprimentos,',
  attachments: [{ id: 'att-1', filename: 'imagem-1.gif', mime: 'image/gif', size: 1_200_000 }],
} as unknown as MailMessage;

const fixedRow = {
  id: summary.id,
  html: '<p>Com os melhores cumprimentos,</p><img src="data:image/gif;base64,R0lGOD">',
  text: 'Com os melhores cumprimentos,',
  attachments: [],
};

const clients: QueryClient[] = [];
const wrapper = () => {
  const client = new QueryClient();
  clients.push(client);
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  invoke.mockReset();
  readOfflineMessage.mockReset();
  keepOfflineMessage.mockReset().mockResolvedValue(false);
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach(c => c.clear());
});

describe('cópia no computador com a assinatura em branco', () => {
  it('reconhece imagens por mostrar (cid:) e ignora as que já vêm no email', () => {
    expect(hasMissingInlineImages({ html: '<img src="cid:sig1@realize">' })).toBe(true);
    expect(hasMissingInlineImages({ html: "<img alt='' src = 'CID:image001.png'>" })).toBe(true);
    expect(hasMissingInlineImages({ html: '<img src="data:image/gif;base64,AAA">' })).toBe(false);
    expect(hasMissingInlineImages({ html: '<p>escrevi cid: no texto</p>' })).toBe(false);
    expect(hasMissingInlineImages({ html: null })).toBe(false);
  });

  it('pede o email outra vez ao servidor: a assinatura aparece e deixa de ser anexo', async () => {
    readOfflineMessage.mockResolvedValue(oldCopy);
    invoke.mockResolvedValue({ data: { ok: true, data: fixedRow }, error: null });
    const { result } = renderHook(() => useMailMessage(summary), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.message).not.toBeNull());
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(result.current.message?.html).toContain('data:image/gif');
    expect(result.current.message?.attachments).toEqual([]);
    // A cópia nova substitui a antiga
    expect(keepOfflineMessage).toHaveBeenCalledWith(
      'qa-user',
      expect.objectContaining({ html: fixedRow.html })
    );
  });

  it('sem resposta do servidor (sem rede), abre a cópia como estava', async () => {
    readOfflineMessage.mockResolvedValue(oldCopy);
    invoke.mockResolvedValue({ data: null, error: new Error('sem rede') });
    const { result } = renderHook(() => useMailMessage(summary), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.message).not.toBeNull());
    expect(result.current.isError).toBe(false);
    expect(result.current.message?.html).toBe(oldCopy.html);
  });

  it('cópia sem imagens em falta abre logo, sem ir ao servidor', async () => {
    readOfflineMessage.mockResolvedValue({ ...oldCopy, html: fixedRow.html, attachments: [] });
    const { result } = renderHook(() => useMailMessage(summary), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.message).not.toBeNull());
    expect(invoke).not.toHaveBeenCalled();
  });
});
