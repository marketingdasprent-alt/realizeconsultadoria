import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  perms: { isLoading: false, isSuperAdmin: false, modules: [] as string[] },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => h.navigate,
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    isLoading: h.perms.isLoading,
    isSuperAdmin: h.perms.isSuperAdmin,
    canView: (m: string) => h.perms.modules.includes(m),
    canExecuteTopic: () => false,
  }),
}));
vi.mock('@/components/admin/AdminPageHeader', () => ({
  AdminPageTitle: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock('@/components/admin/CompanyScopeNotice', () => ({ CompanyScopeNotice: () => null }));
vi.mock('../../context/CompanyScopeContext', () => ({
  useActiveCompanies: () => ({ data: [] }),
  useCompanyScope: () => ({ ids: null, singleCompanyId: null }),
}));
vi.mock('../../components/accesses/EmailsTab', () => ({ EmailsTab: () => <p>aba emails</p> }));
vi.mock('../../components/accesses/CredentialsTab', () => ({ CredentialsTab: () => null }));
vi.mock('../../components/accesses/EquipmentArea', () => ({ EquipmentArea: () => null }));
vi.mock('../../components/paid-services/PaidServicesTab', () => ({ PaidServicesTab: () => null }));

import AccessesPage from '../AccessesPage';

beforeEach(() => {
  vi.clearAllMocks();
  h.perms = { isLoading: false, isSuperAdmin: false, modules: [] };
});

describe('Acessos: quem entra', () => {
  it('entra quem tem o módulo Acessos no perfil, sem ser super admin', () => {
    h.perms.modules = ['accesses'];
    render(<AccessesPage />);
    expect(screen.getByText('aba emails')).toBeInTheDocument();
    expect(h.navigate).not.toHaveBeenCalled();
  });

  it('o super admin entra sempre', () => {
    h.perms.isSuperAdmin = true;
    render(<AccessesPage />);
    expect(screen.getByText('aba emails')).toBeInTheDocument();
  });

  it('sem o módulo volta ao início com aviso', () => {
    render(<AccessesPage />);
    expect(screen.queryByText('aba emails')).toBeNull();
    expect(h.navigate).toHaveBeenCalledWith('/admin');
    expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Acesso negado' }));
  });
});
