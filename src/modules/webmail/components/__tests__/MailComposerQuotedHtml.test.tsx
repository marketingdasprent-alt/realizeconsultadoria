import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Reencaminhar ou responder a um email em HTML: a janela mostra o original como vai sair (com
// imagens e formatação, como no Outlook), e não só o texto.
const { saver } = vi.hoisted(() => ({
  saver: {
    build: null as null | (() => Promise<{ quotedHtml?: string | null }>),
    meta: null as null | (() => { replyHtml?: string; forward?: { html: string } }),
  },
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() }, auth: { getSession: vi.fn() } },
}));
vi.mock('@/modules/social/hooks/useDirectory', () => ({
  useDirectory: () => ({ colleagues: [] }),
}));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ mailOnly: true }),
}));
vi.mock('../../hooks/useDraftSaver', () => ({
  useDraftSaver: (options: { build: never; meta: never }) => {
    saver.build = options.build;
    saver.meta = options.meta;
    return {
      status: 'idle',
      savedAt: null,
      current: () => null,
      flush: vi.fn(async () => true),
      save: vi.fn(),
      isDirty: () => false,
      stop: vi.fn(),
      settled: vi.fn(async () => {}),
      discard: vi.fn(async () => {}),
    };
  },
}));

import { MailComposer } from '../MailComposer';
import { composeSession } from '../../lib/composeSession';
import { draftFrom } from '../../lib/mailFormat';
import type { ComposeDraft, MailMessage } from '../../types';

const account = {
  id: 'a1',
  provider: 'imap',
  authMethod: 'imap',
  email: 'thiago@exemplo.pt',
  displayName: null,
  label: null,
  signatures: [],
  status: 'active',
  lastError: null,
  lastSyncAt: null,
  isDefault: true,
  color: 'blue',
} as never;

const newsletter: MailMessage = {
  id: 'm1',
  accountId: 'a1',
  threadId: 't1',
  from: { name: 'WeGest', email: 'noreply@exemplo.pt' },
  to: [{ name: 'Thiago', email: 'thiago@exemplo.pt' }],
  cc: [],
  replyTo: [],
  subject: 'Um Natal cheio de bons caminhos',
  snippet: '',
  date: new Date(2026, 11, 23, 10, 0).toISOString(),
  unread: false,
  starred: false,
  hasAttachments: false,
  html: '<html><head><style>p{margin:0}</style></head><body><h1 style="color:#c00">Bons caminhos</h1><img src="https://exemplo.pt/natal.png"></body></html>',
  text: 'Bons caminhos',
  attachments: [],
};

const open = (draft: ComposeDraft) =>
  render(
    <MailComposer
      sessionKey="k-quoted"
      draft={draft}
      accounts={[account]}
      onClose={vi.fn()}
      onSend={vi.fn(async () => true)}
      toBase64={vi.fn(async () => '')}
    />
  );

const frame = () => document.querySelector('iframe[title="Mensagem original"]');
const textBox = () => screen.queryByRole('textbox', { name: 'Mensagem original' });

beforeEach(() => {
  composeSession.all().forEach(([key]) => composeSession.set(key, null));
  Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
});
afterEach(() => vi.clearAllMocks());

describe('original em HTML na janela da mensagem', () => {
  it('reencaminhar mostra o email como vai sair, com imagens e formatação', async () => {
    open(draftFrom(newsletter, 'forward', 'thiago@exemplo.pt'));
    const iframe = frame();
    expect(iframe).not.toBeNull();
    const doc = iframe?.getAttribute('srcdoc') ?? '';
    expect(doc).toContain('<h1 style="color:#c00">Bons caminhos</h1>');
    expect(doc).toContain('https://exemplo.pt/natal.png');
    expect(doc).toContain('Mensagem reencaminhada');
    // Sem scripts dentro do original
    expect(iframe?.getAttribute('sandbox')).not.toContain('allow-scripts');
    expect(textBox()).toBeNull();
    expect((await saver.build!()).quotedHtml).toContain('Bons caminhos</h1>');
  });

  it('responder também mostra o original em HTML', async () => {
    open(draftFrom(newsletter, 'reply', 'thiago@exemplo.pt'));
    expect(frame()?.getAttribute('srcdoc')).toContain('escreveu:');
    expect(frame()?.getAttribute('srcdoc')).toContain('Bons caminhos</h1>');
    expect((await saver.build!()).quotedHtml).toContain('Bons caminhos</h1>');
  });

  it('editar o original passa ao texto; mudado, segue sem o HTML, e "Repor" volta ao HTML', async () => {
    open(draftFrom(newsletter, 'forward', 'thiago@exemplo.pt'));
    fireEvent.click(screen.getByRole('button', { name: /Editar o email original/ }));
    expect(frame()).toBeNull();
    const box = textBox() as HTMLTextAreaElement;
    expect(box.value).toContain('Bons caminhos');
    // Só abrir a edição não muda nada: o HTML continua a ir
    expect((await saver.build!()).quotedHtml).toContain('Bons caminhos</h1>');
    expect(screen.getByText(/segue sem as imagens nem a formatação/)).toBeInTheDocument();

    fireEvent.change(box, { target: { value: `${box.value}\nNota minha` } });
    expect((await saver.build!()).quotedHtml).toBeNull();
    // O rascunho reabre com o texto editado, não com o HTML de antes
    expect(saver.meta!().forward?.html).toBe('');

    fireEvent.click(screen.getByRole('button', { name: /Repor o original/ }));
    expect(frame()).not.toBeNull();
    expect(textBox()).toBeNull();
    expect((await saver.build!()).quotedHtml).toContain('Bons caminhos</h1>');
    expect(saver.meta!().forward?.html).toContain('Bons caminhos</h1>');
  });

  it('resposta editada não guarda o HTML de antes no rascunho', () => {
    open(draftFrom(newsletter, 'reply', 'thiago@exemplo.pt'));
    expect(saver.meta!().replyHtml).toContain('Bons caminhos</h1>');
    fireEvent.click(screen.getByRole('button', { name: /Editar o email original/ }));
    const box = textBox() as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: 'cortei' } });
    expect(saver.meta!().replyHtml).toBeUndefined();
  });

  it('mensagem nova não tem original', () => {
    open({ accountId: 'a1', subject: 'Olá' });
    expect(frame()).toBeNull();
    expect(textBox()).toBeNull();
    expect(screen.queryByRole('button', { name: /Editar o email original/ })).toBeNull();
  });
});
