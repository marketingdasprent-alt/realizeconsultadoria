import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Permissões por função (docs/permissoes-por-funcao.md). Base de dados simulada em memória.
type Perm = {
  group_id: string;
  module_key: string;
  topic_key: string | null;
  can_view: boolean;
  can_edit: boolean;
  can_execute: boolean;
  scope?: string;
};
const h = vi.hoisted(() => ({
  perms: [] as Perm[],
  groupDepts: [] as { group_id: string; department_id: string }[],
  supportDepts: [] as { id: string; name: string; is_active: boolean; sort_order: number }[],
  rpcFail: 0,
  insertFail: false,
  calls: [] as string[],
  toast: vi.fn(),
  // EmployeeAdminStatus
  positions: [] as { id: string; name: string; departmentId: string | null }[],
  summary: new Map<string, { groupId: string; permissionCount: number; memberCount: number }>(),
  legacy: { isAdmin: false, groupIds: [] as string[] },
  supers: new Set<string>(),
}));

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/integrations/supabase/client', () => {
  const table = (name: string) => {
    let filter: { col: string; val: unknown } | null = null;
    let op: 'select' | 'delete' = 'select';
    const rows = () => {
      if (name === 'admin_group_permissions') return h.perms;
      if (name === 'admin_group_support_departments') return h.groupDepts;
      if (name === 'support_departments') return h.supportDepts;
      return [];
    };
    const run = () => {
      if (op === 'delete') {
        h.calls.push(`delete ${name}`);
        const keep = (r: Record<string, unknown>) => !(filter && r[filter.col] === filter.val);
        if (name === 'admin_group_permissions') h.perms = h.perms.filter(keep);
        if (name === 'admin_group_support_departments') h.groupDepts = h.groupDepts.filter(keep);
        return { data: null, error: null };
      }
      const data = rows().filter(
        r => !filter || (r as Record<string, unknown>)[filter.col] === filter.val
      );
      return { data, error: null };
    };
    const builder = {
      select: () => builder,
      order: () => builder,
      eq: (col: string, val: unknown) => {
        filter = { col, val };
        return builder;
      },
      delete: () => {
        op = 'delete';
        return builder;
      },
      insert: async (list: unknown[]) => {
        h.calls.push(`insert ${name} ${list.length}`);
        if (name === 'admin_group_permissions' && h.insertFail)
          return { error: { message: 'permission denied for table admin_group_permissions' } };
        if (name === 'admin_group_permissions') h.perms.push(...(list as Perm[]));
        if (name === 'admin_group_support_departments')
          h.groupDepts.push(...(list as { group_id: string; department_id: string }[]));
        return { error: null };
      },
      then: (resolve: (v: unknown) => void) => resolve(run()),
    };
    return builder;
  };
  return {
    supabase: {
      from: table,
      rpc: async (fn: string, args: { _position_id: string }) => {
        h.calls.push(`rpc ${fn} ${args._position_id}`);
        if (h.rpcFail > 0) {
          h.rpcFail -= 1;
          return { data: null, error: { message: 'rede' } };
        }
        return { data: `grp-${args._position_id}`, error: null };
      },
    },
  };
});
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

import { FunctionPermissionsDialog } from '../FunctionPermissionsDialog';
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

const perm = (module_key: string, topic_key: string, view: boolean, exec: boolean): Perm => ({
  group_id: 'grp-p-dir',
  module_key,
  topic_key,
  can_view: view,
  can_edit: exec,
  can_execute: exec,
  scope: 'all',
});

beforeEach(() => {
  vi.clearAllMocks();
  h.calls = [];
  h.rpcFail = 0;
  h.insertFail = false;
  h.perms = [perm('employees', 'view', true, false), perm('requests', 'approve', false, true)];
  h.groupDepts = [{ group_id: 'grp-p-dir', department_id: 'sd-tvde' }];
  h.supportDepts = [
    { id: 'sd-tvde', name: 'TVDE', is_active: true, sort_order: 1 },
    { id: 'sd-rh', name: 'RH', is_active: true, sort_order: 2 },
    { id: 'sd-old', name: 'Antigo', is_active: false, sort_order: 3 },
  ];
});

const openDialog = (onSaved = vi.fn(), onClose = vi.fn()) => {
  wrap(
    <FunctionPermissionsDialog
      position={{ id: 'p-dir', name: 'Diretor TVDE' }}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
  return { onSaved, onClose };
};

describe('Permissões da função (FunctionPermissionsDialog)', () => {
  it('pede o perfil da função e carrega as permissões e os departamentos', async () => {
    openDialog();
    expect(await screen.findByText('2 funcionalidades ativas.')).toBeInTheDocument();
    expect(h.calls[0]).toBe('rpc position_permission_group p-dir');
    expect(screen.getByRole('checkbox', { name: 'Ver: Ver colaboradores' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'TVDE' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'RH' })).not.toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Antigo' })).toBeNull();
  });

  it('«tudo» por módulo marca todas as funcionalidades com ver', async () => {
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ver tudo em Calendário' }));
    expect(screen.getByRole('checkbox', { name: 'Ver tudo em Calendário' })).toBeChecked();
    expect(screen.getByText('3 funcionalidades ativas.')).toBeInTheDocument();
  });

  it('Guardar apaga e volta a inserir as permissões e os departamentos', async () => {
    const { onSaved, onClose } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.click(screen.getByRole('checkbox', { name: 'RH' }));
    await userEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
    expect(h.calls.slice(1)).toEqual([
      'delete admin_group_permissions',
      'insert admin_group_permissions 2',
      'delete admin_group_support_departments',
      'insert admin_group_support_departments 2',
    ]);
    expect(h.perms.find(p => p.topic_key === 'approve')).toMatchObject({
      can_edit: true,
      can_execute: true,
    });
  });

  it('com zero permissões diz que a função não dá acesso e grava sem inserir', async () => {
    h.perms = [];
    const { onSaved } = openDialog();
    expect(
      await screen.findByText('Nenhuma permissão: esta função não dá acesso ao admin.')
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(h.calls).not.toContain('insert admin_group_permissions 0');
    expect(h.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'A função Diretor TVDE deixa de dar acesso ao admin.',
      })
    );
  });

  it('erro ao carregar mostra «Tentar outra vez», que recupera; Guardar fica desligado', async () => {
    h.rpcFail = 1;
    openDialog();
    const retry = await screen.findByRole('button', { name: 'Tentar outra vez' });
    expect(screen.getByRole('button', { name: /Guardar/ })).toBeDisabled();
    await userEvent.click(retry);
    expect(await screen.findByText('2 funcionalidades ativas.')).toBeInTheDocument();
  });

  it('erro ao gravar mostra o aviso e não fecha', async () => {
    h.insertFail = true;
    const { onClose } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Não foi possível guardar as permissões' })
      )
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});

const ficha = (
  over: Partial<{
    user_id: string | null;
    admin_user_id: string | null;
    position: string | null;
    is_active: boolean;
  }> = {}
) => wrap(<EmployeeAdminStatus employee={{ user_id: 'u-1', position: 'Diretor TVDE', ...over }} />);

describe('Ficha → acesso de administrador (EmployeeAdminStatus)', () => {
  beforeEach(() => {
    h.positions = [
      { id: 'p-dir', name: 'Diretor TVDE', departmentId: 'd-tvde' },
      { id: 'p-mec', name: 'Mecânico', departmentId: 'd-ofi' },
    ];
    h.summary = new Map([['p-dir', { groupId: 'grp-p-dir', permissionCount: 17, memberCount: 3 }]]);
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
      await screen.findByText(/A função «Pintor» não está na lista de Configurações → Equipa\./)
    ).toBeInTheDocument();
    second.unmount();
    ficha({ position: 'Mecânico' });
    expect(await screen.findByText('A função Mecânico não tem permissões.')).toBeInTheDocument();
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
