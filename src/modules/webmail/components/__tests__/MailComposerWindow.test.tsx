import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Na app de Windows a mensagem nova abre logo numa janela própria (como no Outlook).
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() }, auth: { getSession: vi.fn() } },
}));
vi.mock('@/modules/social/hooks/useDirectory', () => ({
  useDirectory: () => ({ colleagues: [] }),
}));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ mailOnly: true, aiWriting: true }),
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

const composer = (subject: string, minimized = false) => (
  <MailComposer
    key={subject}
    sessionKey={`k-${subject}`}
    draft={{ accountId: 'acc', subject }}
    accounts={[account]}
    minimized={minimized}
    onClose={vi.fn()}
    onMinimize={vi.fn()}
    onRestore={vi.fn()}
    onSend={vi.fn(async () => true)}
    toBase64={vi.fn(async () => '')}
  />
);

const realUserAgent = navigator.userAgent;
const setUserAgent = (ua: string) =>
  Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true });

let open: ReturnType<typeof vi.fn>;
beforeEach(() => {
  composeSession.all().forEach(([key]) => composeSession.set(key, null));
  Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
  open = vi.fn(() => null);
  vi.spyOn(window, 'open').mockImplementation(open as never);
});
afterEach(() => {
  setUserAgent(realUserAgent);
  vi.restoreAllMocks();
});

describe('mensagem nova noutra janela', () => {
  it('na app de Windows abre logo numa janela própria', () => {
    setUserAgent(`${realUserAgent} RealizeMailDesktop/1.0.2`);
    render(composer('Proposta'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('cada mensagem na sua janela (nomes diferentes)', () => {
    setUserAgent(`${realUserAgent} RealizeMailDesktop/1.0.2`);
    render(
      <>
        {composer('Proposta A')}
        {composer('Proposta B')}
      </>
    );
    expect(open).toHaveBeenCalledTimes(2);
    const names = open.mock.calls.map(call => call[1]);
    expect(names[0]).not.toBe(names[1]);
  });

  it('as que voltam minimizadas não abrem janelas sozinhas', () => {
    setUserAgent(`${realUserAgent} RealizeMailDesktop/1.0.2`);
    render(composer('Proposta', true));
    expect(open).not.toHaveBeenCalled();
  });

  it('no navegador continua na página (o botão "Abrir noutra janela" fica)', () => {
    render(composer('Proposta'));
    expect(open).not.toHaveBeenCalled();
  });
});
