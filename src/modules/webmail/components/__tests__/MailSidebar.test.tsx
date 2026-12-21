import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MailAccount, MailCustomFolder } from '../../types';
import { MailSidebar } from '../MailSidebar';

const account = (id: string, email: string, extra: Partial<MailAccount> = {}): MailAccount => ({
  id,
  provider: 'office365',
  authMethod: 'oauth-microsoft',
  email,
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
  ...extra,
});

const A = account('a', 'marketing@exemplo.pt');
const B = account('b', 'thiago@exemplo.pt');
const folder = (accountId: string, id: string, name: string, unread: number | null = null) =>
  ({ accountId, id, name, parentId: null, unread }) satisfies MailCustomFolder;

const setup = (props: Partial<React.ComponentProps<typeof MailSidebar>> = {}) => {
  const handlers = {
    onFolder: vi.fn(),
    onCustomFolder: vi.fn(),
    onCompose: vi.fn(),
    onSettings: vi.fn(),
    onLists: vi.fn(),
    onReorder: vi.fn(),
    onLabels: vi.fn(),
    onNewFolder: vi.fn(),
  };
  render(
    <MailSidebar
      accounts={[A, B]}
      scope="all"
      folder="inbox"
      unread={{ a: 4, b: 1 }}
      unreadTotal={5}
      customFolders={{ a: [folder('a', 'f1', 'Tickets', 4)], b: [] }}
      customFolder={null}
      {...handlers}
      {...props}
    />
  );
  return handlers;
};

const groupOf = (name: string) => screen.getByRole('group', { name: `Pastas de ${name}` });

describe('MailSidebar (como no Outlook)', () => {
  beforeEach(() => localStorage.clear());

  it('cada caixa é um grupo com as suas pastas, as fixas e as criadas pela pessoa', () => {
    setup();
    const a = groupOf('marketing@exemplo.pt');
    for (const name of ['Entrada', 'Rascunhos', 'Enviados', 'Arquivo', 'Spam', 'Lixo', 'Tickets'])
      expect(within(a).getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    // As vistas ficam em "Todas as caixas", não repetidas em cada caixa
    expect(within(a).queryByRole('button', { name: /^Não lidos/ })).toBeNull();
    expect(
      within(groupOf('todas as caixas')).getByRole('button', { name: /^Não lidos/ })
    ).toBeInTheDocument();
    // A pasta da pessoa só aparece na caixa dela
    expect(
      within(groupOf('thiago@exemplo.pt')).queryByRole('button', { name: /^Tickets/ })
    ).toBeNull();
    // Já não há secções globais de pastas nem de marcadores
    expect(screen.queryByText('As minhas pastas')).toBeNull();
    expect(screen.queryByText('Marcadores')).toBeNull();
  });

  it('carregar numa pasta escolhe a caixa e a pasta ao mesmo tempo', async () => {
    const user = userEvent.setup();
    const h = setup();
    await user.click(
      within(groupOf('thiago@exemplo.pt')).getByRole('button', { name: 'Enviados' })
    );
    expect(h.onFolder).toHaveBeenCalledWith('b', 'sent');
    await user.click(within(groupOf('todas as caixas')).getByRole('button', { name: /^Entrada/ }));
    expect(h.onFolder).toHaveBeenCalledWith('all', 'inbox');
    await user.click(
      within(groupOf('marketing@exemplo.pt')).getByRole('button', { name: /^Tickets/ })
    );
    expect(h.onCustomFolder).toHaveBeenCalledWith({ accountId: 'a', id: 'f1', name: 'Tickets' });
  });

  it('mostra os não lidos na Entrada de cada caixa e na pasta da pessoa', () => {
    setup();
    const a = groupOf('marketing@exemplo.pt');
    expect(within(a).getByRole('button', { name: /^Entrada/ })).toHaveTextContent('4');
    expect(within(a).getByRole('button', { name: /^Tickets/ })).toHaveTextContent('4');
    expect(
      within(groupOf('todas as caixas')).getByRole('button', { name: /^Entrada/ })
    ).toHaveTextContent('5');
  });

  it('o nome da caixa abre e fecha o grupo e a escolha fica guardada', async () => {
    const user = userEvent.setup();
    setup();
    const header = screen.getByRole('button', { name: /^marketing@exemplo\.pt/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    await user.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Pastas de marketing@exemplo.pt' })).toBeNull();
    // Fechado, o número de não lidos passa para o nome da caixa
    expect(header).toHaveTextContent('4');
    expect(JSON.parse(localStorage.getItem('rz.mail.sidebar-groups') ?? '{}')).toEqual({
      a: false,
    });
  });

  it('a pasta aberta fica marcada só na caixa certa', () => {
    setup({ scope: 'b', folder: 'sent' });
    expect(
      within(groupOf('thiago@exemplo.pt')).getByRole('button', { name: 'Enviados' })
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(groupOf('marketing@exemplo.pt')).getByRole('button', { name: 'Enviados' })
    ).not.toHaveAttribute('aria-current');
  });

  it('com muitas caixas abre só a que está à vista', () => {
    const many = ['c', 'd', 'e'].map(id => account(id, `${id}@exemplo.pt`));
    setup({ accounts: [A, B, ...many], scope: 'b' });
    expect(screen.getByRole('button', { name: /^thiago@exemplo\.pt/ })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(screen.getByRole('button', { name: /^marketing@exemplo\.pt/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('com uma só caixa não há "Todas as caixas" e as vistas ficam na caixa', () => {
    setup({ accounts: [A], scope: 'a' });
    expect(screen.queryByRole('button', { name: /^Todas as caixas/ })).toBeNull();
    expect(
      within(groupOf('marketing@exemplo.pt')).getByRole('button', { name: /^Não lidos/ })
    ).toBeInTheDocument();
  });

  it('o menu da caixa leva aos marcadores, à nova pasta e às definições', async () => {
    const user = userEvent.setup();
    const h = setup();
    await user.click(screen.getByRole('button', { name: 'Opções de thiago@exemplo.pt' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Marcadores…' }));
    expect(h.onLabels).toHaveBeenCalledWith('b');
    await user.click(screen.getByRole('button', { name: 'Opções de thiago@exemplo.pt' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Nova pasta…' }));
    expect(h.onNewFolder).toHaveBeenCalledWith('b', null);
    await user.click(screen.getByRole('button', { name: 'Opções de thiago@exemplo.pt' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Definições da caixa…' }));
    expect(h.onSettings).toHaveBeenCalledWith(B);
  });
});
