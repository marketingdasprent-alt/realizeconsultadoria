import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { MailAccount } from '../../types';
import { MailAccountDialog } from '../MailAccountDialog';

vi.mock('../LabelsManager', () => ({
  LabelsManager: ({ accountId }: { accountId: string }) => <p>Marcadores da caixa {accountId}</p>,
}));
vi.mock('../SignaturesManager', () => ({ SignaturesManager: () => null }));

const account: MailAccount = {
  id: 'a',
  provider: 'office365',
  authMethod: 'oauth-microsoft',
  email: 'marketing@exemplo.pt',
  displayName: null,
  label: null,
  signatures: [],
  status: 'active',
  lastError: null,
  lastSyncAt: null,
  isDefault: false,
  color: 'violet',
  shared: false,
  notify: true,
};

const dialog = (props: Partial<React.ComponentProps<typeof MailAccountDialog>> = {}) => (
  <MailAccountDialog
    account={account}
    onClose={vi.fn()}
    onSave={vi.fn().mockResolvedValue(true)}
    onSaveSignatures={vi.fn().mockResolvedValue(true)}
    onReconnect={vi.fn()}
    onDisconnect={vi.fn().mockResolvedValue(undefined)}
    {...props}
  />
);

describe('MailAccountDialog: marcadores nas definições da caixa', () => {
  it('tem o separador "Marcadores" e abre nele quando pedido', () => {
    render(dialog({ initialTab: 'labels' }));
    expect(screen.getByRole('button', { name: 'Marcadores' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByText('Marcadores da caixa a')).toBeInTheDocument();
  });

  it('abre no "Geral" por omissão', () => {
    render(dialog());
    expect(screen.getByRole('button', { name: 'Geral' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Marcadores da caixa a')).toBeNull();
  });

  it('sem marcadores (pré-visualização): sem separador e volta ao "Geral"', () => {
    render(dialog({ initialTab: 'labels', withLabels: false }));
    expect(screen.queryByRole('button', { name: 'Marcadores' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Geral' })).toHaveAttribute('aria-current', 'page');
  });
});
