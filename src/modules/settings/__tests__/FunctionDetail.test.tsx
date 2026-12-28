import { onlineManager } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from '@/test/memorySupabase';
import { queryWrapper } from '@/test/queryWrapper';
import { FunctionDetail } from '../components/functions/FunctionDetail';

// O que cada função pode ver e fazer (docs/permissoes-por-funcao.md).
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => import('@/test/memorySupabase'));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));

const DIR = { id: 'p-dir', name: 'Diretor TVDE' };
const COM = { id: 'p-com', name: 'Diretor Comercial' };
const KEY = 'rz.function-access-clipboard';

const perm = (module_key: string, topic_key: string, scope = 'all') => ({
  group_id: 'grp-p-dir',
  module_key,
  topic_key,
  can_view: topic_key !== 'approve',
  can_edit: topic_key === 'approve',
  can_execute: topic_key === 'approve',
  scope,
});
const rows = (table: string, group = 'grp-p-dir') =>
  memory.tables[table].filter(row => row.group_id === group);
const savedGroup = (id = 'grp-p-dir') => memory.tables.admin_groups.find(row => row.id === id);
const scopes = () =>
  Object.fromEntries(
    rows('admin_group_permissions').map(row => [`${row.module_key}.${row.topic_key}`, row.scope])
  );

beforeEach(() => {
  toast.mockClear();
  sessionStorage.clear();
  memory.reset();
  memory.rpc.position_permission_group = args => `grp-${args._position_id}`;
  memory.tables = {
    admin_group_permissions: [perm('employees', 'view'), perm('requests', 'approve')],
    admin_group_support_departments: [{ group_id: 'grp-p-dir', department_id: 'sd-tvde' }],
    support_departments: [
      { id: 'sd-tvde', name: 'TVDE', is_active: true },
      { id: 'sd-rh', name: 'RH', is_active: true },
      { id: 'sd-old', name: 'Antigo', is_active: false },
    ],
    companies: [
      { id: 'c-rz', name: 'Realize', is_active: true },
      { id: 'c-ua', name: 'UseAuto', is_active: true },
      { id: 'c-old', name: 'Empresa Fechada', is_active: false },
      { id: 'c-old2', name: 'Outra Fechada', is_active: false },
    ],
    company_groups: [{ id: 'cg-1', name: 'Grupo Dasprent' }],
    admin_group_companies: [],
    admin_group_company_groups: [],
    admin_groups: [
      { id: 'grp-p-dir', is_active: true, admin_scope: 'company' },
      { id: 'grp-p-com', is_active: false, admin_scope: 'company' },
    ],
  };
});

const onDirty = vi.fn();
const detail = (position: { id: string; name: string }, canManage = true) => (
  <MemoryRouter>
    <FunctionDetail
      key={position.id}
      position={position}
      departmentName="TVDE"
      peopleCount={3}
      canManage={canManage}
      onDirty={onDirty}
      onRename={vi.fn()}
      onMove={vi.fn()}
      onDelete={vi.fn()}
    />
  </MemoryRouter>
);
const open = (position = DIR) => {
  const view = render(detail(position), { wrapper: queryWrapper() });
  return { openOther: (other: typeof DIR) => view.rerender(detail(other)) };
};
const adminSwitch = () => screen.findByRole('switch', { name: 'Acesso de administrador' });
const scope = (name: RegExp) => screen.getByRole('radio', { name });
const toggle = (name: string) => screen.getByRole('switch', { name });
const module = (name: RegExp) => screen.getByRole('button', { name });
const saveButton = () => screen.queryByRole('button', { name: 'Guardar' });
const save = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() =>
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Permissões guardadas' }))
  );
};
const menuItem = async (name: string | RegExp) => {
  await userEvent.click(screen.getByRole('button', { name: 'Mais opções da função' }));
  return screen.findByRole('menuitem', { name });
};

describe('Permissões de uma função', () => {
  it('mostra o que está gravado, sem departamentos de suporte desligados e sem Guardar', async () => {
    open();
    expect(await adminSwitch()).toBeChecked();
    expect(scope(/A empresa toda/)).toBeChecked();
    expect(toggle('TVDE')).toBeChecked();
    expect(toggle('RH')).not.toBeChecked();
    expect(screen.queryByRole('switch', { name: 'Antigo' })).toBeNull();
    await userEvent.click(module(/^Colaboradores\s*1 de/));
    expect(toggle('Ver colaboradores')).toBeChecked();
    expect(saveButton()).toBeNull();
  });

  it('quem não é Super Admin não vê nem pede as permissões', () => {
    render(detail(DIR, false), { wrapper: queryWrapper() });
    expect(screen.getByText(/Só um Super Admin pode ver e mudar/)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mais opções da função' })).toBeNull();
  });

  it('sem ligação, avisa em vez de ficar parado, e abre quando ela volta', async () => {
    onlineManager.setOnline(false);
    try {
      open();
      expect(await screen.findByText(/as permissões desta função/)).toBeInTheDocument();
      expect(screen.queryByRole('switch')).toBeNull();
    } finally {
      onlineManager.setOnline(true);
    }
    expect(await adminSwitch()).toBeChecked();
  });

  it('«Tudo em» liga o módulo inteiro e a contagem acompanha', async () => {
    open();
    await adminSwitch();
    await userEvent.click(module(/^Colaboradores\s*1 de/));
    await userEvent.click(toggle('Tudo em Colaboradores'));
    expect(toggle('Tudo em Colaboradores')).toBeChecked();
    const [, on, all] = /(\d+) de (\d+)/.exec(module(/^Colaboradores/).textContent ?? '') ?? [];
    expect(on).toBe(all);
  });

  it('Guardar apaga e volta a escrever as permissões, por esta ordem', async () => {
    open();
    await adminSwitch();
    await userEvent.click(toggle('RH'));
    expect(memory.calls).toEqual([]);
    await save();
    expect(memory.calls).toEqual([
      'delete admin_group_permissions',
      'insert admin_group_permissions 2',
      'delete admin_group_support_departments',
      'insert admin_group_support_departments 2',
      'update admin_groups',
      'delete admin_group_companies',
      'delete admin_group_company_groups',
    ]);
    expect(rows('admin_group_permissions').find(row => row.topic_key === 'approve')).toMatchObject({
      can_edit: true,
      can_execute: true,
    });
    await waitFor(() => expect(saveButton()).toBeNull());
  });

  it('sem nenhuma permissão, avisa que a função não dá acesso', async () => {
    open();
    await adminSwitch();
    await userEvent.click(module(/^Colaboradores/));
    await userEvent.click(toggle('Ver colaboradores'));
    await userEvent.click(module(/^Férias e ausências/));
    for (const item of screen.getAllByRole('switch', { checked: true })) {
      const name = item.getAttribute('aria-label');
      if (name !== 'Acesso de administrador' && name !== 'TVDE') await userEvent.click(item);
    }
    await save();
    expect(memory.calls.some(call => call.startsWith('insert admin_group_permissions'))).toBe(
      false
    );
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'A função Diretor TVDE não dá acesso à administração.',
      })
    );
  });

  it('erro ao carregar: diz o quê e «Tentar de novo» recupera', async () => {
    memory.fail['rpc position_permission_group'] = { message: 'rede' };
    open();
    const retry = await screen.findByRole('button', { name: 'Tentar de novo' });
    expect(screen.queryByRole('switch')).toBeNull();
    memory.fail = {};
    await userEvent.click(retry);
    expect(await adminSwitch()).toBeChecked();
  });

  it('erro ao guardar: avisa e as alterações continuam no ecrã', async () => {
    memory.fail['insert admin_group_permissions'] = { message: 'sem permissão' };
    open();
    await adminSwitch();
    await userEvent.click(toggle('RH'));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Não foi possível guardar as permissões' })
      )
    );
    expect(toggle('RH')).toBeChecked();
    expect(saveButton()).toBeEnabled();
  });

  it('Cancelar volta ao que está gravado', async () => {
    open();
    await adminSwitch();
    await userEvent.click(toggle('RH'));
    expect(onDirty).toHaveBeenLastCalledWith(true);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(toggle('RH')).not.toBeChecked();
    expect(onDirty).toHaveBeenLastCalledWith(false);
    expect(memory.calls).toEqual([]);
  });
});

describe('Alcance', () => {
  it('desligar o acesso esconde as opções e grava a função sem administração', async () => {
    open();
    await userEvent.click(await adminSwitch());
    expect(screen.getByText(/só vê os próprios dados/)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    await save();
    expect(savedGroup()?.is_active).toBe(false);
  });

  it('ligar mostra as cinco opções, com «A empresa toda» escolhida', async () => {
    open(COM);
    await userEvent.click(await adminSwitch());
    expect(
      within(screen.getByRole('group', { name: 'Pode ver' })).getAllByRole('radio')
    ).toHaveLength(5);
    expect(scope(/A empresa toda/)).toBeChecked();
    await save();
    expect(savedGroup('grp-p-com')).toMatchObject({ is_active: true, admin_scope: 'company' });
  });

  it('«Empresas escolhidas» exige uma e grava empresas e grupos', async () => {
    open();
    await adminSwitch();
    await userEvent.click(scope(/Empresas escolhidas/));
    expect(screen.getByText('Escolha pelo menos uma empresa ou grupo.')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByRole('switch', { name: 'Empresa Fechada' })).toBeNull();
    await userEvent.click(toggle('UseAuto'));
    await userEvent.click(toggle('Grupo Dasprent'));
    await save();
    expect(savedGroup()?.admin_scope).toBe('custom');
    expect(rows('admin_group_companies').map(row => row.company_id)).toEqual(['c-ua']);
    expect(rows('admin_group_company_groups').map(row => row.company_group_id)).toEqual(['cg-1']);
  });

  it('uma empresa inativa já escolhida continua à vista, para se poder tirar', async () => {
    savedGroup()!.admin_scope = 'custom';
    memory.tables.admin_group_companies = [{ group_id: 'grp-p-dir', company_id: 'c-old' }];
    open();
    await adminSwitch();
    expect(toggle('Empresa Fechada')).toBeChecked();
    expect(screen.queryByRole('switch', { name: 'Outra Fechada' })).toBeNull();
  });

  it('«A minha equipa» grava tudo só para a equipa e esconde «sobre quem»', async () => {
    open();
    await adminSwitch();
    await userEvent.click(module(/^Colaboradores/));
    expect(screen.getAllByRole('combobox', { name: /sobre quem/ }).length).toBeGreaterThan(0);
    await userEvent.click(scope(/A minha equipa/));
    expect(screen.queryByRole('combobox', { name: /sobre quem/ })).toBeNull();
    await save();
    expect(savedGroup()?.admin_scope).toBe('team');
    expect(scopes()).toEqual({ 'employees.view': 'team', 'requests.approve': 'team' });
  });

  it('de «A minha equipa» para «A empresa toda», as permissões voltam a valer para todos', async () => {
    savedGroup()!.admin_scope = 'team';
    memory.tables.admin_group_permissions.forEach(row => (row.scope = 'team'));
    open();
    await adminSwitch();
    expect(scope(/A minha equipa/)).toBeChecked();
    await userEvent.click(scope(/A empresa toda/));
    await save();
    expect(scopes()).toEqual({ 'employees.view': 'all', 'requests.approve': 'all' });
  });

  it('«Tudo» liga todas as permissões e diz que não torna Super Admin', async () => {
    open();
    await adminSwitch();
    await userEvent.click(scope(/^Tudo/));
    expect(screen.getByText(/Não torna a pessoa Super Admin/)).toBeInTheDocument();
    await save();
    expect(savedGroup()?.admin_scope).toBe('all');
    expect(rows('admin_group_permissions').length).toBeGreaterThan(20);
  });

  it('alcances misturados: todas as linhas levam o alcance e as mesmas colunas', async () => {
    memory.tables.admin_group_permissions[0].scope = 'team';
    open();
    await adminSwitch();
    await userEvent.click(toggle('RH'));
    await save();
    expect(scopes()).toEqual({ 'employees.view': 'team', 'requests.approve': 'all' });
    const columns = rows('admin_group_permissions').map(row => Object.keys(row).sort().join());
    expect(new Set(columns).size).toBe(1);
  });

  it('teclado: as setas trocam o alcance e o Espaço desliga o acesso', async () => {
    const user = userEvent.setup();
    open();
    const admin = await adminSwitch();
    scope(/A empresa toda/).focus();
    await user.keyboard('{ArrowDown}');
    expect(scope(/O grupo todo/)).toBeChecked();
    admin.focus();
    await user.keyboard(' ');
    expect(admin).not.toBeChecked();
  });
});

describe('Copiar e colar permissões', () => {
  it('copia o que está no ecrã e cola noutra função; só grava ao Guardar', async () => {
    const { openOther } = open();
    await adminSwitch();
    await userEvent.click(toggle('RH'));
    await userEvent.click(scope(/Empresas escolhidas/));
    await userEvent.click(toggle('UseAuto'));
    await userEvent.click(await menuItem('Copiar permissões'));
    await userEvent.click(screen.getByRole('button', { name: 'Mais opções da função' }));
    expect(screen.queryByRole('menuitem', { name: /^Colar/ })).toBeNull();
    await userEvent.keyboard('{Escape}');

    openOther(COM);
    expect(await adminSwitch()).not.toBeChecked();
    await userEvent.click(await menuItem('Colar permissões de Diretor TVDE'));
    expect(await adminSwitch()).toBeChecked();
    expect(scope(/Empresas escolhidas/)).toBeChecked();
    expect(toggle('RH')).toBeChecked();
    expect(memory.calls).toEqual([]);

    await save();
    expect(rows('admin_group_permissions', 'grp-p-com')).toHaveLength(2);
    expect(rows('admin_group_permissions')).toHaveLength(2);
    expect(rows('admin_group_companies', 'grp-p-com')).toHaveLength(1);
    expect(rows('admin_group_support_departments', 'grp-p-com')).toHaveLength(2);
    expect(savedGroup('grp-p-com')).toMatchObject({ is_active: true, admin_scope: 'custom' });
  });

  it('uma cópia estragada é ignorada', async () => {
    sessionStorage.setItem(KEY, '{não é json');
    open(COM);
    await adminSwitch();
    expect(await menuItem('Copiar permissões')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /^Colar/ })).toBeNull();
  });
});
