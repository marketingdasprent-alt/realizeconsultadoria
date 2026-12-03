import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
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
  summary: new Map<
    string,
    { groupId: string; adminEnabled: boolean; permissionCount: number; memberCount: number }
  >(),
  legacy: { isAdmin: false, groupIds: [] as string[] },
  supers: new Set<string>(),
  // Empresas da função (tabelas genéricas)
  t: {} as Record<string, Record<string, unknown>[]>,
}));

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/integrations/supabase/client', () => {
  const table = (name: string) => {
    let filter: { col: string; val: unknown } | null = null;
    let op: 'select' | 'delete' | 'update' = 'select';
    let patch: Record<string, unknown> = {};
    const rows = () => {
      if (name === 'admin_group_permissions') return h.perms;
      if (name === 'admin_group_support_departments') return h.groupDepts;
      if (name === 'support_departments') return h.supportDepts;
      return h.t[name] ?? [];
    };
    const run = () => {
      if (op === 'update') {
        h.calls.push(`update ${name}`);
        const hit = (h.t[name] ?? []).filter(r => !filter || r[filter.col] === filter.val);
        hit.forEach(r => Object.assign(r, patch));
        return { data: hit.map(r => ({ id: r.id })), error: null };
      }
      if (op === 'delete') {
        h.calls.push(`delete ${name}`);
        const keep = (r: Record<string, unknown>) => !(filter && r[filter.col] === filter.val);
        if (name === 'admin_group_permissions') h.perms = h.perms.filter(keep);
        if (name === 'admin_group_support_departments') h.groupDepts = h.groupDepts.filter(keep);
        if (h.t[name]) h.t[name] = h.t[name].filter(keep);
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
      update: (values: Record<string, unknown>) => {
        op = 'update';
        patch = values;
        return builder;
      },
      maybeSingle: async () => {
        const { data } = run() as { data: unknown[] };
        return { data: data[0] ?? null, error: null };
      },
      insert: async (list: unknown[]) => {
        h.calls.push(`insert ${name} ${list.length}`);
        if (name === 'admin_group_permissions' && h.insertFail)
          return { error: { message: 'permission denied for table admin_group_permissions' } };
        if (name === 'admin_group_permissions') h.perms.push(...(list as Perm[]));
        if (name === 'admin_group_support_departments')
          h.groupDepts.push(...(list as { group_id: string; department_id: string }[]));
        if (h.t[name]) h.t[name].push(...(list as Record<string, unknown>[]));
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
// O Select da Radix não abre no jsdom: um <select> nativo (só o «Copiar de outra função» o usa).
vi.mock('@/components/ui/select', () => ({
  Select: ({
    onValueChange,
    disabled,
    children,
  }: {
    onValueChange: (v: string) => void;
    disabled?: boolean;
    children: React.ReactNode;
  }) => (
    <select
      data-testid="copy-from"
      value=""
      disabled={disabled}
      onChange={e => onValueChange(e.target.value)}
    >
      <option value="">Copiar permissões de outra função…</option>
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
  h.t = {
    companies: [
      { id: 'c-rz', name: 'Realize Consultadoria, Lda', is_active: true },
      { id: 'c-ua', name: 'UseAuto', is_active: true },
      { id: 'c-old', name: 'Empresa Fechada', is_active: false },
      { id: 'c-old2', name: 'Outra Fechada', is_active: false },
    ],
    company_groups: [{ id: 'cg-1', name: 'Grupo Dasprent' }],
    admin_group_companies: [],
    admin_group_company_groups: [],
    admin_groups: [{ id: 'grp-p-dir', is_active: true, admin_scope: 'company' }],
  };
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
      'update admin_groups',
      'delete admin_group_companies',
      'delete admin_group_company_groups',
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
        description: 'A função Diretor TVDE não dá acesso ao admin.',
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

describe('Permissão de admin e alcance (FunctionPermissionsDialog + FunctionCompaniesSection)', () => {
  const scope = (name: RegExp) => screen.getByRole('radio', { name });
  const adminSwitch = () => screen.getByRole('switch', { name: 'Permissão de admin' });
  const group = () => h.t.admin_groups[0];
  const save = async (onSaved: ReturnType<typeof vi.fn>) => {
    await userEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  };

  it('desligada: diz que ninguém entra, esconde o alcance e grava is_active=false', async () => {
    const { onSaved } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(adminSwitch()).toBeChecked();
    expect(scope(/A empresa toda/)).toBeChecked();
    await userEvent.click(adminSwitch());
    expect(
      screen.getByText(/Desligada: ninguém entra no admin por esta função/)
    ).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Alcance do admin' })).toBeNull();
    await save(onSaved);
    expect(group().is_active).toBe(false);
    expect(h.toast).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'A função Diretor TVDE não dá acesso ao admin.' })
    );
  });

  it('ligar a partir de desligada mostra as 5 opções, com A empresa toda por omissão', async () => {
    h.t.admin_groups[0] = { id: 'grp-p-dir', is_active: false, admin_scope: 'company' };
    const { onSaved } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(adminSwitch()).not.toBeChecked();
    await userEvent.click(adminSwitch());
    const radios = within(
      screen.getByRole('radiogroup', { name: 'Alcance do admin' })
    ).getAllByRole('radio');
    expect(radios).toHaveLength(5);
    expect(scope(/A empresa toda/)).toBeChecked();
    await save(onSaved);
    expect(group()).toMatchObject({ is_active: true, admin_scope: 'company' });
  });

  it('Empresas escolhidas: exige uma, grava as duas tabelas e o admin_scope=custom', async () => {
    const { onSaved } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.click(scope(/Empresas escolhidas/));
    expect(screen.getByText('Escolha pelo menos uma empresa ou grupo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Guardar/ })).toBeDisabled();
    expect(screen.queryByRole('checkbox', { name: 'Empresa Fechada' })).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', { name: 'UseAuto' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Grupo Dasprent' }));
    await save(onSaved);
    expect(group().admin_scope).toBe('custom');
    expect(h.t.admin_group_companies.map(r => r.company_id)).toEqual(['c-ua']);
    expect(h.t.admin_group_company_groups.map(r => r.company_group_id)).toEqual(['cg-1']);
  });

  it('A minha equipa grava todas as permissões com scope=team', async () => {
    const { onSaved } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.click(scope(/A minha equipa/));
    await save(onSaved);
    expect(group().admin_scope).toBe('team');
    expect(h.perms).toHaveLength(2);
    expect(h.perms.every(p => p.scope === 'team')).toBe(true);
  });

  it('de A minha equipa para A empresa toda: as permissões deixam de estar só na equipa', async () => {
    h.t.admin_groups[0].admin_scope = 'team';
    h.perms = h.perms.map(p => ({ ...p, scope: 'team' }));
    const { onSaved } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(scope(/A minha equipa/)).toBeChecked();
    await userEvent.click(scope(/A empresa toda/));
    await save(onSaved);
    expect(group().admin_scope).toBe('company');
    expect(h.perms.map(p => `${p.module_key}.${p.topic_key}=${p.scope ?? 'all'}`)).toEqual([
      'employees.view=all',
      'requests.approve=all',
    ]);
  });

  it('com A minha equipa os seletores de alcance da grelha ficam escondidos', async () => {
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    const moduleBar = () =>
      screen.queryByRole('group', {
        name: /Alcance de todas as funcionalidades de Colaboradores/,
      }) ?? screen.queryByLabelText(/Alcance de todas as funcionalidades de Colaboradores/);
    const topicToggle = () => screen.queryByLabelText(/^Alcance de Ver colaboradores/);
    expect(moduleBar()).not.toBeNull();
    expect(topicToggle()).not.toBeNull();
    await userEvent.click(scope(/A minha equipa/));
    expect(moduleBar()).toBeNull();
    expect(topicToggle()).toBeNull();
    await userEvent.click(scope(/A empresa toda/));
    expect(moduleBar()).not.toBeNull();
  });

  it('Tudo marca todos os módulos (ver e executar) e avisa que não é Super Admin', async () => {
    const { onSaved } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.click(scope(/^Tudo/));
    expect(screen.getByText(/Não fica Super Admin/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Ver tudo em Calendário' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Executar tudo em Colaboradores' })).toBeChecked();
    await save(onSaved);
    expect(group().admin_scope).toBe('all');
    expect(h.perms.length).toBeGreaterThan(20);
  });

  it('ao abrir, o alcance gravado volta (grupo, escolhidas com a inativa, tudo)', async () => {
    h.t.admin_groups[0].admin_scope = 'group';
    const first = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(scope(/O grupo todo/)).toBeChecked();
    first.onClose();
    cleanup();
    h.t.admin_groups[0].admin_scope = 'custom';
    h.t.admin_group_companies = [{ group_id: 'grp-p-dir', company_id: 'c-old' }];
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(scope(/Empresas escolhidas/)).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Empresa Fechada' })).toBeChecked();
    cleanup();
    h.t.admin_groups[0].admin_scope = 'all';
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(scope(/^Tudo/)).toBeChecked();
    expect(screen.getByText(/Não fica Super Admin/)).toBeInTheDocument();
  });

  it('teclado: Tab chega ao interruptor, Espaço desliga; setas trocam o alcance', async () => {
    const user = userEvent.setup();
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    scope(/A empresa toda/).focus();
    await user.keyboard('{ArrowDown}');
    expect(scope(/O grupo todo/)).toBeChecked();
    adminSwitch().focus();
    await user.keyboard(' ');
    expect(adminSwitch()).not.toBeChecked();
  });
});

describe('Copiar permissões de outra função', () => {
  const copy = () => screen.queryByTestId('copy-from') as HTMLSelectElement | null;
  const options = () => [...(copy()?.options ?? [])].slice(1).map(o => o.textContent);

  beforeEach(() => {
    h.positions = [
      { id: 'p-dir', name: 'Diretor TVDE', departmentId: 'd-tvde' },
      { id: 'p-com', name: 'Diretor Comercial', departmentId: 'd-com' },
      { id: 'p-mec', name: 'Mecânico', departmentId: 'd-ofi' },
      { id: 'p-sem', name: 'Sem Perfil', departmentId: 'd-ofi' },
      { id: 'p-off', name: 'Desligada Com Perms', departmentId: 'd-ofi' },
    ];
    h.summary = new Map([
      ['p-dir', { groupId: 'grp-p-dir', adminEnabled: true, permissionCount: 2, memberCount: 3 }],
      ['p-com', { groupId: 'grp-com', adminEnabled: true, permissionCount: 1, memberCount: 0 }],
      ['p-mec', { groupId: 'grp-mec', adminEnabled: false, permissionCount: 0, memberCount: 0 }],
      ['p-sem', { groupId: 'grp-sem', adminEnabled: true, permissionCount: 0, memberCount: 0 }],
      ['p-off', { groupId: 'grp-off', adminEnabled: false, permissionCount: 3, memberCount: 0 }],
    ]);
    h.t.admin_groups.push(
      { id: 'grp-com', job_position_id: 'p-com', is_active: true, admin_scope: 'custom' },
      { id: 'grp-off', job_position_id: 'p-off', is_active: false, admin_scope: 'company' }
    );
    h.perms.push({
      group_id: 'grp-com',
      module_key: 'calendar',
      topic_key: 'view',
      can_view: true,
      can_edit: false,
      can_execute: false,
      scope: 'all',
    });
    h.groupDepts.push({ group_id: 'grp-com', department_id: 'sd-rh' });
    h.t.admin_group_companies.push({ group_id: 'grp-com', company_id: 'c-ua' });
  });

  it('lista só as outras funções com permissões ou admin ligado, sem a própria', async () => {
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(options()).toEqual(['Diretor Comercial', 'Sem Perfil', 'Desligada Com Perms']);
  });

  it('copiar preenche tudo, avisa e não grava nada sozinho', async () => {
    const { onSaved } = openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    const before = h.calls.length;
    await userEvent.selectOptions(copy()!, 'p-com');
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Permissões de Diretor Comercial copiadas',
          description: 'Reveja e carregue em Guardar para as gravar nesta função.',
        })
      )
    );
    expect(screen.getByText('1 funcionalidade ativa.')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Ver: Ver calendário' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Ver: Ver colaboradores' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'RH' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'TVDE' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /Empresas escolhidas/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'UseAuto' })).toBeChecked();
    expect(h.calls.slice(before).some(c => /insert|update|delete|rpc/.test(c))).toBe(false);
    expect(onSaved).not.toHaveBeenCalled();
    // A origem não muda.
    expect(h.perms.filter(p => p.group_id === 'grp-p-dir')).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(h.perms.filter(p => p.group_id === 'grp-p-dir').map(p => p.topic_key)).toEqual(['view']);
    expect(h.perms.find(p => p.group_id === 'grp-p-dir')?.module_key).toBe('calendar');
    expect(h.t.admin_groups[0]).toMatchObject({ is_active: true, admin_scope: 'custom' });
    expect(h.t.admin_group_companies.filter(r => r.group_id === 'grp-p-dir')).toEqual([
      { group_id: 'grp-p-dir', company_id: 'c-ua' },
    ]);
  });

  it('copiar uma função com a permissão de admin desligada desliga-a aqui', async () => {
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.selectOptions(copy()!, 'p-off');
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Permissão de admin' })).not.toBeChecked()
    );
  });

  it('função sem perfil: avisa que ainda não tem permissões e não mexe na janela', async () => {
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    await userEvent.selectOptions(copy()!, 'p-sem');
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'A função Sem Perfil ainda não tem permissões' })
      )
    );
    expect(screen.getByText('2 funcionalidades ativas.')).toBeInTheDocument();
  });

  it('sem outras funções com permissões, a lista não aparece', async () => {
    h.summary = new Map([
      ['p-dir', { groupId: 'grp-p-dir', adminEnabled: true, permissionCount: 2, memberCount: 3 }],
    ]);
    openDialog();
    await screen.findByText('2 funcionalidades ativas.');
    expect(copy()).toBeNull();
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
      await screen.findByText(/A função «Pintor» não está na lista de Configurações → Equipa\./)
    ).toBeInTheDocument();
    second.unmount();
    ficha({ position: 'Mecânico' });
    expect(
      await screen.findByText('A função Mecânico não tem a permissão de admin ligada.')
    ).toBeInTheDocument();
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
