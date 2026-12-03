import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CompanyViewer } from '../../../../lib/sharing';

const h = vi.hoisted(() => ({
  viewers: {} as Record<string, CompanyViewer[]>,
  addAdmin: vi.fn(),
  removeAdmin: vi.fn(),
}));

vi.mock('../../../../services/sharingService', () => ({
  sharingService: { companyViewers: (id: string) => Promise.resolve(h.viewers[id] ?? []) },
}));
vi.mock('../../../../services/companyMembershipService', () => ({
  companyMembershipService: {
    addAdmin: h.addAdmin,
    removeAdmin: h.removeAdmin,
    companyEmployeesWithAccount: () =>
      Promise.resolve([
        { name: 'Bruno Dias', email: 'bruno@x.pt', user_id: 'bruno', is_active: true },
      ]),
  },
}));
vi.mock('../../../../hooks/usePlatformAdmins', () => ({
  usePlatformAdmins: () => ({
    admins: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    invite: vi.fn(),
    remove: vi.fn(),
  }),
}));
vi.mock('@/components/admin/ChangeAdminPasswordDialog', () => ({ default: () => null }));
vi.mock('@/components/admin/RepairMixedAccountDialog', () => ({ default: () => null }));
vi.mock('../../../sharing/ReauthDialog', () => ({ ReauthDialog: () => null }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
// Selects e menu da Radix não abrem no jsdom: versões simples.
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
vi.mock('@/components/admin/CompanySelect', () => ({
  CompanySelect: ({
    companies,
    value,
    onChange,
    allLabel,
    'aria-label': label,
  }: {
    companies: { id: string; name: string }[];
    value: string;
    onChange: (v: string) => void;
    allLabel?: string;
    'aria-label'?: string;
  }) => (
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value={allLabel ? 'all' : ''}>{allLabel ?? '—'}</option>
      {companies.map(c => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select data-testid="select" value={value} onChange={e => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

import { AdminsManager } from '../AdminsManager';

const v = (user_id: string, name: string, kind: CompanyViewer['kind']): CompanyViewer => ({
  user_id,
  name,
  email: `${user_id}@x.pt`,
  kind,
  role: kind,
  is_company_admin: kind === 'admin_empresa',
});

const COMPANIES = [
  { id: 'a', name: 'Alfa' },
  { id: 'b', name: 'Beta' },
];

const renderIt = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminsManager companies={COMPANIES} isSuperAdmin currentUserId="ana" />
    </QueryClientProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.addAdmin.mockResolvedValue({ company_id: 'a', user_id: 'bruno', role: 'admin' });
  h.removeAdmin.mockResolvedValue({ company_id: 'a', user_id: 'rui', role: 'gestor' });
  h.viewers = {
    a: [v('ana', 'Ana Silva', 'admin_empresa'), v('rui', 'Rui Costa', 'gestor')],
    b: [v('ana', 'Ana Silva', 'admin_empresa'), v('paulo', 'Paulo Simão', 'admin_empresa')],
  };
});

describe('Configurações → Acessos (AdminsManager)', () => {
  it('uma linha por pessoa, com as empresas juntas, em vez de um bloco por empresa', async () => {
    renderIt();
    const ana = (await screen.findByText('Ana Silva')).closest('li')!;
    expect(within(ana).getAllByText('Alfa, Beta').length).toBeGreaterThan(0);
    expect(within(ana).getByText('Você')).toBeInTheDocument();
    expect(screen.getAllByText('Ana Silva')).toHaveLength(1);
    const rui = screen.getByText('Rui Costa').closest('li')!;
    expect(within(rui).getByText('Gestor')).toBeInTheDocument();
  });

  it('o filtro de empresa mostra só quem gere essa empresa', async () => {
    renderIt();
    await screen.findByText('Paulo Simão');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Empresa' }), 'a');
    expect(screen.queryByText('Paulo Simão')).toBeNull();
    expect(screen.getByText('Rui Costa')).toBeInTheDocument();
  });

  it('«Novo administrador» escolhe um colaborador com conta, sem palavra-passe', async () => {
    renderIt();
    await screen.findByText('Ana Silva');
    await userEvent.click(screen.getByRole('button', { name: /Novo administrador/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/Palavra-passe/)).toBeNull();
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: 'Empresa' }), 'a');
    const [person] = within(dialog).getAllByTestId('select');
    await waitFor(() =>
      expect(within(person).getByText('Bruno Dias · bruno@x.pt')).toBeInTheDocument()
    );
    await userEvent.selectOptions(person, 'bruno');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adicionar' }));
    await waitFor(() => expect(h.addAdmin).toHaveBeenCalledWith('a', 'bruno', 'admin'));
  });

  it('«⋯ → Empresas» retira a pessoa de uma empresa; o último admin não se retira', async () => {
    renderIt();
    const rui = (await screen.findByText('Rui Costa')).closest('li')!;
    await userEvent.click(within(rui).getByRole('menuitem', { name: 'Empresas' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Retirar de Alfa' }));
    await waitFor(() => expect(h.removeAdmin).toHaveBeenCalledWith('a', 'rui'));
  });

  it('o único administrador de uma empresa fica com o botão desligado', async () => {
    h.viewers.b = [v('paulo', 'Paulo Simão', 'admin_empresa')];
    renderIt();
    const paulo = (await screen.findByText('Paulo Simão')).closest('li')!;
    await userEvent.click(within(paulo).getByRole('menuitem', { name: 'Empresas' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Retirar de Beta' })).toBeDisabled();
  });
});
