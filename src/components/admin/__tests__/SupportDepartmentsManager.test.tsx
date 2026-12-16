import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SupportDepartmentsManager from '../SupportDepartmentsManager';

const auth = vi.hoisted(() => ({ role: 'employee' as string | null, isSuperAdmin: false }));

vi.mock('@/integrations/supabase/client', () => {
  const rows = [{ id: 'd1', name: 'Marketing', description: null, is_active: true, sort_order: 1 }];
  const chain: Record<string, unknown> = {};
  const proxy = new Proxy(chain, {
    get(_target, method: string) {
      if (method === 'then') {
        return (resolve: (value: unknown) => unknown) => resolve({ data: rows, error: null });
      }
      return () => proxy;
    },
  });
  return { supabase: { from: () => proxy } };
});
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ role: auth.role }) }));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({ isSuperAdmin: auth.isSuperAdmin }),
}));
vi.mock('../SupportDepartmentMembers', () => ({ default: () => <div>painel de membros</div> }));

beforeEach(() => {
  auth.role = 'employee';
  auth.isSuperAdmin = false;
});

describe('SupportDepartmentsManager: quem vê «Membros»', () => {
  it('o super admin com ficha de colaborador (papel employee) vê o botão', async () => {
    auth.isSuperAdmin = true;
    render(<SupportDepartmentsManager />);
    expect(await screen.findByRole('button', { name: /Membros de Marketing/ })).toBeInTheDocument();
  });

  it('o papel admin vê o botão', async () => {
    auth.role = 'admin';
    render(<SupportDepartmentsManager />);
    expect(await screen.findByRole('button', { name: /Membros de Marketing/ })).toBeInTheDocument();
  });

  it('quem não é equipa da plataforma não vê o botão', async () => {
    auth.role = 'company_admin';
    render(<SupportDepartmentsManager />);
    expect(await screen.findByText('Marketing')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Membros de/ })).not.toBeInTheDocument();
  });
});
