import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Pré-visualização de anexo no telemóvel: o X não tapa os botões (captura do Thiago, mensagem 2667).
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() }, auth: { getSession: vi.fn() } },
}));
vi.mock('../../lib/attachments', async importOriginal => ({
  ...(await importOriginal<typeof import('../../lib/attachments')>()),
  loadAttachment: vi.fn(() => new Promise(() => {})),
}));

import { AttachmentPreview, type PreviewTarget } from '../AttachmentPreview';

const target: PreviewTarget = {
  accountId: 'acc',
  messageId: 'm1',
  attachment: {
    id: 'a1',
    filename: 'Contrato de prestação de serviços.pdf',
    mime: 'application/pdf',
    size: 10,
  } as never,
};

describe('AttachmentPreview no telemóvel', () => {
  it('título numa linha própria longe do X, botões a quebrar por baixo; nome fixo do Novo email', () => {
    const onNewEmail = vi.fn();
    render(
      <AttachmentPreview
        target={target}
        onClose={vi.fn()}
        onDownload={vi.fn()}
        onNewEmail={onNewEmail}
      />
    );
    const dialog = screen.getByRole('dialog');
    const title = within(dialog).getByText('Contrato de prestação de serviços.pdf');
    expect(title.className).toMatch(/\bw-full\b/);
    expect(title.className).toMatch(/\bpr-8\b/);
    expect(title.className).toMatch(/sm:pr-0/);
    const row = title.parentElement!;
    expect(row.className).toMatch(/\bflex-wrap\b/);
    expect(row.className).toMatch(/sm:flex-nowrap/);
    expect(row.className).toMatch(/sm:pr-8/);

    const button = within(dialog).getByRole('button', { name: 'Novo email com anexo' });
    expect(within(button).getByText('Novo email').className).toMatch(/sm:hidden/);
    expect(within(button).getByText('Novo email com anexo').className).toMatch(/hidden sm:inline/);
    expect(within(dialog).getAllByRole('button', { name: /Novo email/ })).toHaveLength(1);
    fireEvent.click(button);
    expect(onNewEmail).toHaveBeenCalledWith(target);
    expect(within(dialog).getByRole('button', { name: /Descarregar/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Copiar/ })).toBeInTheDocument();
  });

  it('abre em ecrã inteiro: ocupa a janela toda, sem largura máxima nem cantos', () => {
    render(
      <AttachmentPreview
        target={target}
        onClose={vi.fn()}
        onDownload={vi.fn()}
        onNewEmail={vi.fn()}
      />
    );
    const cls = screen.getByRole('dialog').className;
    expect(cls).toMatch(/h-\[100dvh\]/);
    expect(cls).toMatch(/\bw-full\b/);
    expect(cls).toMatch(/\bmax-w-none\b/);
    expect(cls).toMatch(/sm:max-w-none/);
    expect(cls).toMatch(/sm:rounded-none/);
    expect(cls).not.toMatch(/max-w-lg|sm:max-w-4xl|86vh|rounded-\[28px\]/);
  });
});
