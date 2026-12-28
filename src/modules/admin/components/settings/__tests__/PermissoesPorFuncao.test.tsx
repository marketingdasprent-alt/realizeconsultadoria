import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from '@/test/memorySupabase';

// Permissões por função (docs/permissoes-por-funcao.md). Base de dados simulada em memória.
const h = vi.hoisted(() => ({
  positions: [] as { id: string; name: string; departmentId: string | null }[],
  summary: new Map<
    string,
    { groupId: string; adminEnabled: boolean; permissionCount: number; memberCount: number }
  >(),
  legacy: { isAdmin: false, groupIds: [] as string[] },
  supers: new Set<string>(),
}));

vi.mock('@/integrations/supabase/client', () => import('@/test/memorySupabase'));
vi.mock('../../../hooks/useCatalog', () => ({
  usePositions: () => ({
    items: h.positions,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  usePositionAdminSummary: () => ({
    data: h.summary,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('../../../services/employeeAdminService', () => ({
  employeeAdminService: { state: async () => h.legacy },
  superAdminIds: async () => h.supers,
}));

import { EmployeeAdminStatus } from '../../employee/EmployeeAdminStatus';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const wrap = (ui: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

beforeEach(() => memory.reset());

const ficha = (
  over: Partial<{
    user_id: string | null;
    admin_user_id: string | null;
    position: string | null;
    is_active: boolean;
  }> = {}
) =>
  wrap(
    <EmployeeAdminStatus
      employee={{ id: 'e-1', user_id: 'u-1', position: 'Diretor TVDE', ...over }}
    />
  );

describe('Ficha → acesso de administrador (EmployeeAdminStatus)', () => {
  beforeEach(() => {
    h.positions = [
      { id: 'p-dir', name: 'Diretor TVDE', departmentId: 'd-tvde' },
      { id: 'p-mec', name: 'Mecânico', departmentId: 'd-ofi' },
    ];
    h.summary = new Map([
      ['p-dir', { groupId: 'grp-p-dir', adminEnabled: true, permissionCount: 17, memberCount: 3 }],
    ]);
    h.legacy = { isAdmin: false, groupIds: ['grp-p-dir'] };
    h.supers = new Set();
  });

  it('Super Admin pela conta: «É Super Admin», sem o aviso de acesso à parte', async () => {
    // Caso real do Paulo Simão: função sem permissões, grupo Super Admin e papel admin.
    h.supers = new Set(['u-1']);
    h.legacy = { isAdmin: true, groupIds: ['grp-super'] };
    ficha({ position: 'Diretor Geral' });
    expect(await screen.findByText('É Super Admin')).toBeInTheDocument();
    expect(screen.getByText(/Acesso total a todas as empresas/)).toBeInTheDocument();
    expect(screen.queryByText(/dado à parte/)).toBeNull();
    expect(screen.queryByText(/Sem acesso ao admin/)).toBeNull();
  });

  it('Super Admin pela conta de admin ligada (admin_user_id)', async () => {
    h.supers = new Set(['adm-1']);
    ficha({ admin_user_id: 'adm-1', position: 'Mecânico' });
    expect(await screen.findByText('É Super Admin')).toBeInTheDocument();
  });

  it('não é Super Admin quando a lista tem outras contas', async () => {
    h.supers = new Set(['outra']);
    ficha();
    expect(await screen.findByText('É administrador pela função Diretor TVDE')).toBeInTheDocument();
    expect(screen.queryByText('É Super Admin')).toBeNull();
  });

  it('ficha inativa com função com permissões não é admin pela função', async () => {
    ficha({ is_active: false });
    expect(
      await screen.findByText('A ficha está inativa: não entra no admin pela função.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/É administrador pela função/)).toBeNull();
  });

  it('é admin pela função, com o número de permissões', async () => {
    ficha();
    expect(await screen.findByText('É administrador pela função Diretor TVDE')).toBeInTheDocument();
    expect(screen.getByText(/17 permissões/)).toBeInTheDocument();
    expect(screen.queryByText(/dado à parte/)).toBeNull();
  });

  it('sem acesso: sem função, função fora da lista e função sem permissões', async () => {
    const { unmount } = ficha({ position: '' });
    expect(await screen.findByText('A ficha não tem função. Escolha-a acima.')).toBeInTheDocument();
    unmount();
    const second = ficha({ position: 'Pintor' });
    expect(
      await screen.findByText(/A função «Pintor» não está na lista de Definições → Funções/)
    ).toBeInTheDocument();
    second.unmount();
    ficha({ position: 'Mecânico' });
    expect(
      await screen.findByText('A função Mecânico não tem a permissão de admin ligada.')
    ).toBeInTheDocument();
  });

  describe('com funções adicionais', () => {
    beforeEach(() => {
      h.positions.push(
        { id: 'p-frota', name: 'Diretor de Frota', departmentId: 'd-frota' },
        { id: 'p-gestor', name: 'Gestor TVDE', departmentId: 'd-tvde' }
      );
      h.summary.set('p-frota', {
        groupId: 'grp-frota',
        adminEnabled: true,
        permissionCount: 5,
        memberCount: 1,
      });
      h.summary.set('p-gestor', {
        groupId: 'grp-gestor',
        adminEnabled: false,
        permissionCount: 3,
        memberCount: 0,
      });
      h.legacy = { isAdmin: false, groupIds: ['grp-p-dir', 'grp-frota'] };
    });

    it('só a adicional dá admin: a função e as permissões dela', async () => {
      memory.tables.employee_extra_positions = [{ employee_id: 'e-1', position_id: 'p-frota' }];
      ficha({ position: 'Gestor TVDE' });
      expect(
        await screen.findByText('É administrador pela função Diretor de Frota')
      ).toBeInTheDocument();
      expect(screen.getByText(/5 permissões/)).toBeInTheDocument();
      expect(screen.queryByText(/Sem acesso/)).toBeNull();
      expect(screen.queryByText(/dado à parte/)).toBeNull();
    });

    it('principal e adicional com admin: as duas, juntando as permissões', async () => {
      memory.tables.employee_extra_positions = [{ employee_id: 'e-1', position_id: 'p-frota' }];
      ficha();
      expect(
        await screen.findByText('É administrador pelas funções Diretor TVDE e Diretor de Frota')
      ).toBeInTheDocument();
      expect(screen.getByText(/Junta as permissões destas funções/)).toBeInTheDocument();
    });

    it('adicional sem admin ligado não conta; o texto fala da principal', async () => {
      memory.tables.employee_extra_positions = [{ employee_id: 'e-1', position_id: 'p-gestor' }];
      ficha({ position: 'Mecânico' });
      expect(
        await screen.findByText('A função Mecânico não tem a permissão de admin ligada.')
      ).toBeInTheDocument();
      expect(screen.queryByText(/É administrador/)).toBeNull();
    });

    it('ficha inativa não é admin nem pela adicional', async () => {
      memory.tables.employee_extra_positions = [{ employee_id: 'e-1', position_id: 'p-frota' }];
      ficha({ position: 'Gestor TVDE', is_active: false });
      expect(
        await screen.findByText('A ficha está inativa: não entra no admin pela função.')
      ).toBeInTheDocument();
    });

    it('as adicionais de outra ficha não contam', async () => {
      memory.tables.employee_extra_positions = [{ employee_id: 'outra', position_id: 'p-frota' }];
      ficha({ position: 'Gestor TVDE' });
      expect(await screen.findByText(/Sem acesso ao admin pela função/)).toBeInTheDocument();
    });
  });

  it('função com permissões mas com a permissão de admin desligada não é admin', async () => {
    h.summary = new Map([
      ['p-dir', { groupId: 'grp-p-dir', adminEnabled: false, permissionCount: 17, memberCount: 0 }],
    ]);
    ficha();
    expect(
      await screen.findByText('A função Diretor TVDE não tem a permissão de admin ligada.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/É administrador pela função/)).toBeNull();
  });

  it('sem conta na app', async () => {
    ficha({ user_id: null });
    expect(await screen.findByText(/ainda não tem conta na app/)).toBeInTheDocument();
  });

  it('acesso dado à parte: papel admin ou grupo que não é perfil de função', async () => {
    h.legacy = { isAdmin: true, groupIds: [] };
    const { unmount } = ficha({ position: 'Mecânico' });
    expect(await screen.findByText(/Também tem acesso ao admin dado à parte/)).toBeInTheDocument();
    unmount();
    h.legacy = { isAdmin: false, groupIds: ['grp-rh'] };
    ficha({ position: 'Mecânico' });
    expect(await screen.findByText(/Também tem acesso ao admin dado à parte/)).toBeInTheDocument();
  });
});
