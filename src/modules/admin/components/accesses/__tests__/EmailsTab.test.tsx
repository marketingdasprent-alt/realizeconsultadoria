import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Credential, MailboxStatus } from '../../../lib/credentials';

const h = vi.hoisted(() => ({
  link: vi.fn(),
  reveal: vi.fn(),
  data: null as unknown,
}));

vi.mock('../../../hooks/useCredentials', () => ({ useScopedCredentials: () => h.data }));
vi.mock('../../../hooks/useEmailActions', () => ({
  useEmailActions: () => ({
    linking: new Set<string>(),
    bulk: { running: false, done: 0, total: 0 },
    link: h.link,
    linkAll: vi.fn(),
    savePeople: vi.fn(),
    associate: vi.fn(),
    remove: vi.fn(),
  }),
}));
vi.mock('../../../services/credentialService', () => ({
  credentialService: { revealPassword: h.reveal },
}));
vi.mock('../panel/AccessPanel', () => ({ AccessPanel: () => null }));
vi.mock('../EmailPeopleDialog', () => ({ EmailPeopleDialog: () => null }));
vi.mock('@/components/admin/DeleteConfirmDialog', () => ({ default: () => null }));
// O menu «⋯» da Radix não abre no jsdom: o gatilho e os itens como botões simples.
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuSeparator: () => null,
  DropdownMenuItem: ({
    children,
    onSelect,
  }: {
    children: React.ReactNode;
    onSelect: () => void;
  }) => (
    <button type="button" role="menuitem" onClick={onSelect}>
      {children}
    </button>
  ),
}));

import { EmailsTab } from '../EmailsTab';

const PERSONAL = { name: 'Email Pessoal', icon: null };
const DEPARTMENT = { name: 'Email Departamental', icon: null };

const credential = (
  id: string,
  username: string,
  companyId: string | null,
  category = PERSONAL,
  employeeId: string | null = null
): Credential => ({
  id,
  title: username,
  username,
  password: '',
  url: null,
  notes: null,
  company_id: companyId,
  category_id: category === PERSONAL ? 'cat-p' : 'cat-d',
  employee_id: employeeId,
  companies: companyId ? { name: companyId === 'c-a' ? 'Alfa' : 'Beta' } : null,
  access_categories: category,
  employees: null,
});

const employee = (id: string, name: string, companyId: string) => ({
  id,
  name,
  company_id: companyId,
  is_active: true,
  user_id: `u-${id}`,
});

const mailbox = (accessId: string, members: string[], error: string | null = null) =>
  ({
    access_id: accessId,
    account_id: `acc-${accessId}`,
    status: error ? 'error' : 'active',
    last_error: error,
    provider: null,
    members,
  }) as MailboxStatus;

beforeEach(() => {
  vi.clearAllMocks();
  h.reveal.mockResolvedValue('segredo123');
  h.data = {
    isLoading: false,
    isError: false,
    refresh: vi.fn(),
    companies: [
      { id: 'c-a', name: 'Alfa', domain: null },
      { id: 'c-b', name: 'Beta', domain: null },
    ],
    categories: [],
    employees: [
      employee('e1', 'Ana Silva', 'c-a'),
      employee('e2', 'Rui Costa', 'c-a'),
      employee('e3', 'Rita Sousa', 'c-a'),
      employee('e4', 'Bruno Dias', 'c-b'),
    ],
    credentials: [
      credential('m1', 'ana@alfa.pt', 'c-a', PERSONAL, 'e1'),
      credential('m2', 'geral@alfa.pt', 'c-a', DEPARTMENT),
      credential('m3', 'bruno@beta.pt', 'c-b', PERSONAL, 'e4'),
      credential('m4', 'antigo@beta.pt', 'c-b', DEPARTMENT),
    ],
    shares: new Map([['m2', ['e1', 'e2', 'e3']]]),
    mailboxes: new Map([
      ['m1', mailbox('m1', ['u-e1'])],
      ['m3', mailbox('m3', ['u-e4'], 'Autenticação falhou')],
    ]),
  };
});

describe('Acessos → Emails', () => {
  it('lista as empresas à esquerda com quantos emails têm e filtra ao escolher', async () => {
    render(<EmailsTab canManage />);
    const rail = screen.getByRole('navigation', { name: 'Empresas' });
    const alfa = within(rail).getByRole('button', { name: /^Alfa\s*2$/ });
    expect(within(rail).getByRole('button', { name: /^Todas as empresas\s*4$/ })).toHaveAttribute(
      'aria-current',
      'true'
    );
    expect(screen.getByText('bruno@beta.pt')).toBeInTheDocument();

    await userEvent.click(alfa);
    expect(alfa).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('ana@alfa.pt')).toBeInTheDocument();
    expect(screen.queryByText('bruno@beta.pt')).toBeNull();
  });

  it('linha curta: pessoas como «Ana, Rita +1» e a palavra-passe escondida até se pedir', () => {
    render(<EmailsTab canManage />);
    const row = screen.getByText('geral@alfa.pt').closest('li')!;
    expect(within(row).getAllByText('Ana, Rita +1').length).toBeGreaterThan(0);
    expect(within(row).getByText('••••••••')).toBeInTheDocument();
    expect(h.reveal).not.toHaveBeenCalled();
    expect(within(row).getByText('Por ligar')).toBeInTheDocument();
  });

  it('a palavra-passe mostra-se na própria linha, como nos Acessos, sem abrir o painel', async () => {
    render(<EmailsTab canManage />);
    const row = screen.getByText('bruno@beta.pt').closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Mostrar palavra-passe' }));
    expect(h.reveal).toHaveBeenCalledWith('m3');
    expect(await within(row).findByText('segredo123')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Copiar palavra-passe' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('«Precisa de atenção» mostra os números e filtra ao clicar', async () => {
    render(<EmailsTab canManage />);
    const errors = screen.getByRole('button', { name: '1 com erro' });
    screen.getByRole('button', { name: '1 por ligar' });
    screen.getByRole('button', { name: '1 sem pessoas' });

    await userEvent.click(errors);
    expect(errors).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('bruno@beta.pt')).toBeInTheDocument();
    expect(screen.queryByText('ana@alfa.pt')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
    expect(screen.getByText('ana@alfa.pt')).toBeInTheDocument();
  });

  it('clicar na linha abre o painel com a palavra-passe, as pessoas e o erro', async () => {
    render(<EmailsTab canManage />);
    await userEvent.click(screen.getByRole('button', { name: 'Ver detalhes de bruno@beta.pt' }));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).getByText('Autenticação falhou')).toBeInTheDocument();
    expect(within(panel).getByText('Bruno Dias')).toBeInTheDocument();

    await userEvent.click(within(panel).getByRole('button', { name: /mostrar/i }));
    expect(h.reveal).toHaveBeenCalledWith('m3');
    expect(await within(panel).findByText('segredo123')).toBeInTheDocument();

    await userEvent.click(within(panel).getByRole('button', { name: 'Reparar' }));
    expect(h.link).toHaveBeenCalledWith(expect.objectContaining({ id: 'm3' }));
  });

  it('o menu «⋯» tem as ações da caixa', async () => {
    render(<EmailsTab canManage />);
    const row = screen.getByText('ana@alfa.pt').closest('li')!;
    expect(
      within(row).getByRole('button', { name: 'Mais ações de ana@alfa.pt' })
    ).toBeInTheDocument();
    await userEvent.click(within(row).getByRole('menuitem', { name: 'Testar no Webmail' }));
    expect(h.link).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
    expect(within(row).getByRole('menuitem', { name: 'Eliminar' })).toBeInTheDocument();
  });
});
