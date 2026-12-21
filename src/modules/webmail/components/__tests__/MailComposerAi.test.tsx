import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Quem vê o "Usar IA" na mensagem nova: o Realize, e na app de email só a conta do Realize.
const { workspace } = vi.hoisted(() => ({
  workspace: { current: {} as { mailOnly?: boolean; aiWriting?: boolean } },
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() }, auth: { getSession: vi.fn() } },
}));
vi.mock('@/modules/social/hooks/useDirectory', () => ({
  useDirectory: () => ({ colleagues: [] }),
}));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => workspace.current,
}));
vi.mock('../../hooks/useDraftSaver', () => ({
  useDraftSaver: () => ({
    status: 'idle',
    savedAt: null,
    current: () => null,
    flush: vi.fn(async () => true),
    save: vi.fn(),
    isDirty: () => false,
    stop: vi.fn(),
    settled: vi.fn(async () => {}),
    discard: vi.fn(async () => {}),
  }),
}));
vi.mock('@/modules/ai/services/aiService', () => ({
  rewriteText: vi.fn(),
  AiError: class extends Error {},
}));

import { MailComposer } from '../MailComposer';
import { composeSession } from '../../lib/composeSession';

const account = {
  id: 'acc',
  provider: 'imap',
  authMethod: 'imap',
  email: 'marketing@exemplo.pt',
  displayName: null,
  label: null,
  signatures: [],
  status: 'active',
  lastError: null,
  lastSyncAt: null,
  isDefault: true,
  color: 'blue',
} as never;

const renderComposer = () =>
  render(
    <MailComposer
      sessionKey="k-ia"
      draft={{ accountId: 'acc', subject: 'Proposta' }}
      accounts={[account]}
      onClose={vi.fn()}
      onSend={vi.fn(async () => true)}
      toBase64={vi.fn(async () => '')}
    />
  );

beforeEach(() => {
  composeSession.all().forEach(([key]) => composeSession.set(key, null));
  Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
});
afterEach(() => vi.clearAllMocks());

describe('"Usar IA" na mensagem nova', () => {
  it('no Realize aparece', () => {
    workspace.current = {};
    renderComposer();
    expect(screen.getByText('Usar IA')).toBeInTheDocument();
  });

  it('na app de email (e na app de Windows) aparece com a conta do Realize', () => {
    workspace.current = { mailOnly: true, aiWriting: true };
    renderComposer();
    expect(screen.getByText('Usar IA')).toBeInTheDocument();
  });

  it('na app de email não aparece a clientes de fora nem a postos', () => {
    workspace.current = { mailOnly: true };
    renderComposer();
    expect(screen.queryByText('Usar IA')).not.toBeInTheDocument();
  });
});
