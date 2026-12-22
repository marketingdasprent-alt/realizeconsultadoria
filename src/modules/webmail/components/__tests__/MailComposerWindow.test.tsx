import { act, fireEvent, render, screen, within } from '@testing-library/react';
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

/** Uma janela do Windows a fingir: documento próprio, fechar, minimizar e o X do sistema. */
const fakeWindow = () => {
  const doc = document.implementation.createHTMLDocument('');
  const gone: (() => void)[] = [];
  const child = {
    document: doc,
    closed: false,
    minimized: false,
    screenX: 1900,
    screenY: 120,
    innerWidth: 900,
    innerHeight: 700,
    focus: vi.fn(),
    close: vi.fn(() => {
      child.closed = true;
    }),
    addEventListener: (type: string, fn: () => void) => type === 'pagehide' && gone.push(fn),
    removeEventListener: vi.fn(),
    /** A pessoa carrega no X do Windows. */
    closeBySystem: () => {
      child.closed = true;
      gone.forEach(fn => fn());
    },
    /** A pessoa carrega no "—" do Windows: a janela vai para a barra de tarefas, fora do ecrã. */
    minimizeBySystem: () => {
      Object.assign(child, { minimized: true, screenX: -32000, screenY: -32000, innerWidth: 0 });
    },
  };
  Object.defineProperty(doc, 'visibilityState', {
    get: () => (child.minimized ? 'hidden' : 'visible'),
  });
  return child;
};

/** O botão Minimizar dentro da janela da mensagem. */
const minimizeIn = (child: { document: Document }) =>
  child.document.body.querySelector<HTMLElement>('button[aria-label="Minimizar"]')!;

/** Clique dentro da outra janela (o documento dela não tem `window` no jsdom). */
const clickInWindow = (element: HTMLElement) =>
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

describe('janela da mensagem na app de Windows (como no Outlook)', () => {
  const props = () => ({
    onClose: vi.fn(),
    onMinimize: vi.fn(),
    onRestore: vi.fn(),
  });
  const view = (handlers: ReturnType<typeof props>, minimized = false) => (
    <MailComposer
      sessionKey="k-outlook"
      draft={draft}
      accounts={[account]}
      minimized={minimized}
      {...handlers}
      onSend={vi.fn(async () => true)}
      toBase64={vi.fn(async () => '')}
    />
  );
  const draft = { accountId: 'acc', subject: 'Proposta' };

  it('tem Minimizar e não tem "Trazer de volta"; minimizar deixa-a na barra em baixo', () => {
    setUserAgent(`${realUserAgent} RealizeMailDesktop/1.0.2`);
    const child = fakeWindow();
    open.mockReturnValue(child);
    const handlers = props();
    render(view(handlers));
    const inWindow = within(child.document.body);
    expect(inWindow.queryByText('Trazer de volta')).toBeNull();
    expect(screen.queryByText('Trazer de volta')).toBeNull();
    clickInWindow(minimizeIn(child));
    expect(child.close).toHaveBeenCalled();
    expect(handlers.onMinimize).toHaveBeenCalled();
    expect(handlers.onRestore).not.toHaveBeenCalled();
  });

  it('clicar na barra em baixo reabre-a na sua janela, no mesmo sítio', () => {
    setUserAgent(`${realUserAgent} RealizeMailDesktop/1.0.2`);
    const first = fakeWindow();
    open.mockReturnValue(first);
    const handlers = props();
    const { rerender } = render(view(handlers));
    clickInWindow(minimizeIn(first));
    // A página põe-na na barra em baixo
    rerender(view(handlers, true));
    expect(screen.getByRole('button', { name: 'Abrir a mensagem' })).toBeTruthy();
    open.mockReturnValue(fakeWindow());
    // Clicar na barra: a página volta a abri-la
    rerender(view(handlers, false));
    expect(open).toHaveBeenCalledTimes(2);
    expect(open.mock.calls[1][2]).toContain('width=900,height=700,left=1900,top=120');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('com a mensagem na sua janela, a barra em baixo é igual às outras e mostra a janela (mesmo minimizada no Windows)', () => {
    vi.useFakeTimers();
    try {
      setUserAgent(`${realUserAgent} RealizeMailDesktop/1.0.2`);
      const first = fakeWindow();
      open.mockReturnValue(first);
      const handlers = props();
      render(view(handlers));
      expect(screen.queryByText(/noutra janela/)).toBeNull();
      // Esteve à vista no outro monitor e depois foi minimizada no "—" do Windows
      act(() => {
        vi.advanceTimersByTime(600);
      });
      first.minimizeBySystem();
      const second = fakeWindow();
      open.mockReturnValue(second);
      fireEvent.click(screen.getByRole('button', { name: 'Abrir a mensagem' }));
      // Abre de novo, à frente, no lugar e tamanho em que estava à vista
      expect(first.close).toHaveBeenCalled();
      expect(open).toHaveBeenCalledTimes(2);
      expect(open.mock.calls[1][2]).toContain('width=900,height=700,left=1900,top=120');
      expect(second.document.body.querySelector('button[aria-label="Minimizar"]')).toBeTruthy();
      expect(handlers.onClose).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('o X do Windows fecha a mensagem (não volta para a janela principal)', () => {
    setUserAgent(`${realUserAgent} RealizeMailDesktop/1.0.2`);
    const child = fakeWindow();
    open.mockReturnValue(child);
    const handlers = props();
    render(view(handlers));
    act(() => child.closeBySystem());
    expect(handlers.onClose).toHaveBeenCalled();
    expect(handlers.onRestore).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('no navegador a janela própria mantém o "Trazer de volta"', () => {
    const child = fakeWindow();
    open.mockReturnValue(child);
    render(view(props()));
    fireEvent.click(screen.getByRole('button', { name: 'Abrir noutra janela' }));
    expect(within(child.document.body).getByText('Trazer de volta')).toBeTruthy();
  });
});
