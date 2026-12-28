import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from '@/test/memorySupabase';
import { queryWrapper } from '@/test/queryWrapper';
import SupportPage from '../pages/SupportPage';

// Quem pode escolher quem responde: igual à regra da base (admin ou Super Admin).
const h = vi.hoisted(() => ({ role: 'employee', isSuperAdmin: false }));
vi.mock('@/integrations/supabase/client', () => import('@/test/memorySupabase'));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }), toast: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ role: h.role }) }));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({ isSuperAdmin: h.isSuperAdmin }),
}));
vi.mock('@/modules/support/hooks/useDepartmentMembers', () => ({
  useDepartmentMembers: () => ({ roster: { isLoading: false, data: { members: [] } } }),
}));
vi.mock('../components/support/SystemsSection', () => ({ SystemsSection: () => null }));

const open = async (role: string, isSuperAdmin: boolean) => {
  Object.assign(h, { role, isSuperAdmin });
  render(
    <MemoryRouter>
      <SupportPage />
    </MemoryRouter>,
    { wrapper: queryWrapper() }
  );
  expect(await screen.findByText('TVDE')).toBeInTheDocument();
  return screen.queryByRole('button', { name: 'Escolher quem responde em TVDE' });
};

describe('Definições → Suporte', () => {
  beforeEach(() => {
    memory.reset();
    memory.tables = {
      support_departments: [{ id: 's-1', name: 'TVDE', is_active: true, sort_order: 1 }],
      support_ticket_subjects: [],
    };
  });

  it('Super Admin com conta de colaborador escolhe quem responde', async () => {
    expect(await open('employee', true)).not.toBeNull();
  });
  it('conta de administração escolhe quem responde', async () => {
    expect(await open('admin', false)).not.toBeNull();
  });
  it('administrador de uma empresa não vê a opção', async () => {
    expect(await open('company_admin', false)).toBeNull();
  });
});
