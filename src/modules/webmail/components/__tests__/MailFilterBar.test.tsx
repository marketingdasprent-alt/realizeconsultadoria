import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NO_FILTER, toggleFilter } from '../../lib/listFilter';
import type { MailAccount, MailLabel } from '../../types';
import { MailFilterBar } from '../MailFilterBar';

describe('MailFilterBar', () => {
  it('mostra Todos, Não lidos, Com estrela e Com anexos, com "Todos" ativo sem filtros', () => {
    render(<MailFilterBar filter={NO_FILTER} onToggle={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['Não lidos', 'Lidos', 'Com estrela', 'Com anexos'])
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
  });

  it('com filtros ligados "Todos" deixa de estar ativo e os ligados ficam marcados', () => {
    const filter = toggleFilter(toggleFilter(NO_FILTER, 'unread'), 'attachments');
    render(<MailFilterBar filter={filter} onToggle={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Não lidos' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Com anexos' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Com estrela' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('o botão mostra texto curto (cabe na lista estreita) e o nome completo fica para leitores de ecrã', () => {
    render(<MailFilterBar filter={NO_FILTER} onToggle={vi.fn()} onClear={vi.fn()} />);
    const star = screen.getByRole('button', { name: 'Com estrela' });
    expect(star).toHaveTextContent('Estrela');
    expect(star).toHaveAttribute('title', 'Com estrela');
    expect(screen.getByRole('button', { name: 'Com anexos' })).toHaveTextContent('Anexos');
  });

  it('"Lidos" pode ser desativado (pasta Não lidos) e então não chama nada', () => {
    const onToggle = vi.fn();
    render(
      <MailFilterBar filter={NO_FILTER} onToggle={onToggle} onClear={vi.fn()} disabled={['read']} />
    );
    const read = screen.getByRole('button', { name: 'Lidos' });
    expect(read).toBeDisabled();
    expect(read).toHaveAttribute('title', expect.stringContaining('só de não lidos'));
    fireEvent.click(read);
    expect(onToggle).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Não lidos' })).toBeEnabled();
  });

  it('cada chip chama o seu filtro e "Todos" limpa', () => {
    const onToggle = vi.fn();
    const onClear = vi.fn();
    render(<MailFilterBar filter={NO_FILTER} onToggle={onToggle} onClear={onClear} />);
    fireEvent.click(screen.getByRole('button', { name: 'Com estrela' }));
    expect(onToggle).toHaveBeenCalledWith('starred');
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    expect(onClear).toHaveBeenCalled();
  });

  describe('Marcador (saiu da barra lateral)', () => {
    const account = {
      id: 'a',
      email: 'marketing@exemplo.pt',
      label: null,
      color: 'violet',
    } as MailAccount;
    const label = (id: string, name: string) =>
      ({
        id,
        accountId: 'a',
        name,
        color: 'red',
        onApply: { folderId: null, folderName: null, markRead: false, removeLabelIds: [] },
      }) as MailLabel;
    const groups = [{ account, labels: [label('l1', 'Por tratar'), label('l2', 'Tratado')] }];

    it('escolher um marcador filtra a lista; "Todos" deixa de estar ativo', async () => {
      const user = userEvent.setup();
      const onPick = vi.fn();
      const { rerender } = render(
        <MailFilterBar
          filter={NO_FILTER}
          onToggle={vi.fn()}
          onClear={vi.fn()}
          labels={{ groups, selected: null, counts: { l1: 3 }, onPick }}
        />
      );
      await user.click(screen.getByRole('button', { name: 'Marcador' }));
      await user.click(await screen.findByRole('menuitem', { name: /Por tratar/ }));
      expect(onPick).toHaveBeenCalledWith({ accountId: 'a', labelId: 'l1' });

      rerender(
        <MailFilterBar
          filter={NO_FILTER}
          onToggle={vi.fn()}
          onClear={vi.fn()}
          labels={{ groups, selected: { accountId: 'a', labelId: 'l1' }, onPick }}
        />
      );
      expect(screen.getByRole('button', { name: 'Marcador: Por tratar' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute(
        'aria-pressed',
        'false'
      );
      await user.click(screen.getByRole('button', { name: 'Marcador: Por tratar' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Mostrar todos os emails' }));
      expect(onPick).toHaveBeenLastCalledWith(null);
    });

    it('"Gerir marcadores…" abre os marcadores da caixa', async () => {
      const user = userEvent.setup();
      const onManage = vi.fn();
      render(
        <MailFilterBar
          filter={NO_FILTER}
          onToggle={vi.fn()}
          onClear={vi.fn()}
          labels={{ groups, selected: null, onPick: vi.fn(), onManage }}
        />
      );
      await user.click(screen.getByRole('button', { name: 'Marcador' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Gerir marcadores…' }));
      expect(onManage).toHaveBeenCalledWith('a');
    });

    it('sem marcadores nas caixas à vista o botão não aparece', () => {
      render(
        <MailFilterBar
          filter={NO_FILTER}
          onToggle={vi.fn()}
          onClear={vi.fn()}
          labels={{ groups: [], selected: null, onPick: vi.fn() }}
        />
      );
      expect(screen.queryByRole('button', { name: 'Marcador' })).toBeNull();
    });
  });
});
