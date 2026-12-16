import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SupportDepartmentMembers from '../SupportDepartmentMembers';

type Row = Record<string, unknown>;

// BD em memória: os filtros filtram e as escritas ficam, para se ver o efeito final e não só a chamada.
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  /** Erro a devolver por "tabela:operação" (select, upsert, insert, delete). */
  errors: {} as Record<string, { code: string; message: string }>,
  /** Tabelas onde a RLS filtra o DELETE em silêncio: não apaga nada e não dá erro. */
  blockedDeletes: new Set<string>(),
  /** Total de fichas que a BD diz ter (para simular o limite de linhas). */
  employeesCount: null as number | null,
  writes: [] as { table: string; op: string; rows: unknown }[],
}));
const toast = vi.hoisted(() => vi.fn());
const permissions = vi.hoisted(() => ({ isSuperAdmin: true }));

vi.mock('@/integrations/supabase/client', () => {
  const from = (table: string) => {
    let op = 'select';
    let payload: Row[] = [];
    let keepsExisting = false;
    const filters: ((row: Row) => boolean)[] = [];
    const run = () => {
      const error = db.errors[`${table}:${op}`];
      if (error) return { data: null, error, count: null };
      const rows = db.tables[table] ?? [];
      if (op === 'insert' || op === 'upsert') {
        db.writes.push({ table, op, rows: payload });
        const isSame = (a: Row, b: Row) =>
          a.support_department_id === b.support_department_id && a.user_id === b.user_id;
        const isNew = (p: Row) => !rows.some(r => isSame(r, p));
        const isReplaced = (r: Row) => op === 'upsert' && payload.some(p => isSame(r, p));
        db.tables[table] = keepsExisting
          ? [...rows, ...payload.filter(isNew)]
          : [...rows.filter(r => !isReplaced(r)), ...payload];
        return { data: null, error: null };
      }
      const matched = rows.filter(row => filters.every(filter => filter(row)));
      if (op === 'delete') {
        if (db.blockedDeletes.has(table)) return { data: [], error: null };
        db.writes.push({ table, op, rows: matched });
        db.tables[table] = rows.filter(row => !matched.includes(row));
      }
      const count = table === 'employees' ? (db.employeesCount ?? matched.length) : matched.length;
      return { data: matched, error: null, count };
    };
    const where = (filter: (row: Row) => boolean) => {
      filters.push(filter);
      return builder;
    };
    const write = (name: string, rows: Row | Row[] = []) => {
      op = name;
      payload = [rows].flat();
      return builder;
    };
    const builder = {
      select: () => builder,
      insert: (rows: Row | Row[]) => write('insert', rows),
      upsert: (rows: Row | Row[], options: { ignoreDuplicates?: boolean }) => {
        keepsExisting = !!options.ignoreDuplicates;
        return write('upsert', rows);
      },
      delete: () => write('delete'),
      eq: (column: string, value: unknown) => where(row => row[column] === value),
      in: (column: string, values: unknown[]) => where(row => values.includes(row[column])),
      not: (column: string) => where(row => row[column] != null),
      ilike: (column: string, pattern: string) => {
        const text = pattern.slice(1, -1).replace(/\\(.)/g, '$1').toLowerCase();
        const read = (row: Row) =>
          column.split('.').reduce<unknown>((value, key) => (value as Row)?.[key], row);
        return where(row => String(read(row)).toLowerCase().includes(text));
      },
      order: () => builder,
      limit: () => builder,
      then: (resolve: (value: unknown) => unknown) => resolve(run()),
    };
    return builder;
  };
  return { supabase: { from, rpc: async () => ({ data: [], error: null }) } };
});
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u-admin' } }) }));
vi.mock('@/hooks/useAdminPermissions', () => ({ useAdminPermissions: () => permissions }));

const employee = (
  user_id: string | null,
  name: string,
  department: string | null,
  over: Row = {}
): Row => ({ user_id, name, department, company_id: 'c1', is_active: true, ...over });
const manual = (user_id: string, support_department_id = 'd1'): Row => ({
  support_department_id,
  user_id,
});
const teamLink = (department: string): Row => ({ support_department_id: 'd1', department });

const renderMembers = (departmentName = 'Marketing | TI') =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
    >
      <SupportDepartmentMembers departmentId="d1" departmentName={departmentName} />
    </QueryClientProvider>
  );
const memberList = (departmentName = 'Marketing | TI') =>
  screen.findByRole('list', { name: `Membros de ${departmentName}` });
const memberIds = () =>
  db.tables.support_department_members
    .filter(row => row.support_department_id === 'd1')
    .map(row => row.user_id)
    .sort();
const clickRemove = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name: `Remover ${name}` }));
/** Um acesso de email, com dono e/ou partilhado (caixa departamental). */
const mailbox = (username: string, owner: Row | null, sharedWith: string[] = []): Row => ({
  username,
  access_categories: { name: 'Email Departamental' },
  employees: owner,
  employee_department_emails: sharedWith.map(user_id => ({ employees: { user_id } })),
});
const memberEmails = () =>
  db.tables.support_member_emails.map(row => [row.user_id, row.email] as [string, string]);
const pickEmail = async (email: string) =>
  userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${email}`) }));
const confirmRemove = async () =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remover' })
  );
const expectErrorToast = (description: unknown) =>
  waitFor(() =>
    expect(toast).toHaveBeenCalledWith({ title: 'Erro', description, variant: 'destructive' })
  );

beforeEach(() => {
  toast.mockClear();
  permissions.isSuperAdmin = true;
  db.errors = {};
  db.blockedDeletes = new Set();
  db.employeesCount = null;
  db.writes = [];
  db.tables = {
    companies: [{ id: 'c1', name: 'DASP' }],
    employees: [],
    support_department_members: [],
    support_department_teams: [],
    support_member_emails: [],
    accesses: [],
  };
});

describe('SupportDepartmentMembers: ver quem está', () => {
  it('mostra quem foi adicionado e quem entra pela ficha, com a empresa, sem repetir', async () => {
    db.tables.support_department_teams = [teamLink('Marketing e TI')];
    db.tables.support_department_members = [manual('u-ju'), manual('u-x'), manual('u-z', 'd2')];
    db.tables.employees = [
      employee('u-ju', 'Juliana Reis', 'Marketing e TI'),
      employee('u-th', 'Thiago Reis', 'Marketing e TI'),
      employee('u-out', 'Saiu Daqui', 'Marketing e TI', { is_active: false }),
      employee(null, 'Sem Conta', 'Marketing e TI'),
      employee('u-fi', 'Filipa Sá', 'Financeiro'),
    ];
    renderMembers();
    const items = within(await memberList()).getAllByRole('listitem');
    expect(items.map(item => item.textContent)).toEqual([
      expect.stringContaining('Juliana Reis'),
      expect.stringContaining('Thiago Reis'),
      expect.stringContaining('Conta sem ficha'),
    ]);
    await waitFor(() =>
      expect(items[1].textContent).toContain('DASP · entra pela ficha: Marketing e TI')
    );
    expect(screen.getByText('3 pessoas respondem aos tickets de Marketing | TI')).toBeVisible();
    // Toda a gente se pode remover
    expect(within(await memberList()).getAllByRole('button', { name: /^Remover/ })).toHaveLength(3);
  });

  it('sem ninguém, diz quem responde entretanto', async () => {
    renderMembers('Recursos Humanos');
    expect(await screen.findByText('Recursos Humanos ainda não tem membros')).toBeVisible();
    expect(screen.getByText(/só os administradores de cada empresa respondem/)).toBeVisible();
  });

  it('quem não vê todas as empresas é avisado de que a lista pode não ser toda', async () => {
    permissions.isSuperAdmin = false;
    db.tables.support_department_teams = [teamLink('Marketing e TI')];
    renderMembers();
    expect(await screen.findByText(/Pode haver mais gente a responder/)).toBeVisible();
    expect(screen.getByText('Ninguém das suas empresas está em Marketing | TI')).toBeVisible();
    expect(screen.queryByText(/ainda não tem membros/)).toBeNull();
  });

  it.each(['support_department_members', 'support_department_teams', 'employees'])(
    'falha a ler %s: avisa e deixa tentar de novo, sem dizer que está vazio',
    async table => {
      db.tables.support_department_teams = [teamLink('Marketing e TI')];
      db.errors[`${table}:select`] = { code: '42501', message: 'rls' };
      renderMembers();
      expect(await screen.findByText('Não foi possível carregar os membros.')).toBeVisible();
      expect(screen.queryByText(/ainda não tem membros/)).toBeNull();
      db.errors = {};
      await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
      expect(await screen.findByText(/ainda não tem membros/)).toBeVisible();
    }
  );
});

describe('SupportDepartmentMembers: adicionar', () => {
  it('sugere quem tem esse departamento na ficha e adiciona todos de uma vez', async () => {
    db.tables.employees = [
      employee('u-a', 'Ana Costa', 'Recursos Humanos'),
      employee('u-b', 'Bia Lopes', 'recursos humanos'),
      employee('u-c', 'Carlos Dias', 'Financeiro'),
    ];
    renderMembers('Recursos Humanos');
    const list = await screen.findByRole('list', { name: 'Sugestões' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar todos (2)' }));
    expect(within(await memberList('Recursos Humanos')).getAllByRole('listitem')).toHaveLength(2);
    expect(memberIds()).toEqual(['u-a', 'u-b']);
    expect(toast).toHaveBeenCalledWith({ title: '2 pessoas adicionadas a Recursos Humanos' });
    // Já cá estão todos: as sugestões desaparecem
    expect(screen.queryByRole('list', { name: 'Sugestões' })).toBeNull();
  });

  it('pesquisa a partir de 2 letras, sem quem já é membro, e guarda quem adicionou', async () => {
    db.tables.support_department_members = [manual('u-ju')];
    db.tables.employees = [
      employee('u-ju', 'Juliana Reis', null),
      employee('u-jo', 'João Reis', null, { email: 'joao@x.pt' }),
    ];
    renderMembers();
    await memberList();
    const search = screen.getByLabelText('Adicionar pessoa a Marketing | TI');
    await userEvent.type(search, 'r');
    expect(screen.queryByRole('list', { name: 'Resultados' })).toBeNull();
    await userEvent.type(search, 'eis');
    const addJoao = await screen.findByRole('button', { name: 'Adicionar João Reis' });
    expect(screen.queryByRole('button', { name: 'Adicionar Juliana Reis' })).toBeNull();
    await userEvent.click(addJoao);
    // Só entra depois de escolhido o email de notificação
    expect(await screen.findByText('Email de notificação de João Reis')).toBeVisible();
    expect(db.writes).toEqual([]);
    await pickEmail('joao@x.pt');
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ title: 'João Reis adicionado a Marketing | TI' })
    );
    expect(db.writes[0]).toEqual({
      table: 'support_department_members',
      op: 'upsert',
      rows: [{ support_department_id: 'd1', user_id: 'u-jo', created_by: 'u-admin' }],
    });
    expect(memberEmails()).toEqual([['u-jo', 'joao@x.pt']]);
    expect(await within(await memberList()).findByText('João Reis')).toBeVisible();
  });

  it('% e _ no nome contam como texto', async () => {
    db.tables.employees = [employee('u-jo', 'João Reis', null)];
    renderMembers();
    await userEvent.type(await screen.findByLabelText('Adicionar pessoa a Marketing | TI'), '%_');
    expect(await screen.findByText(/Ninguém para adicionar com este nome/)).toBeVisible();
  });

  it('sem permissão: mensagem clara, sem texto cru da BD', async () => {
    db.tables.employees = [employee('u-a', 'Ana Costa', 'Marketing e TI', { email: 'ana@x.pt' })];
    db.errors['support_department_members:upsert'] = { code: '42501', message: 'raw' };
    renderMembers();
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar Ana Costa' }));
    await pickEmail('ana@x.pt');
    await expectErrorToast('Sem permissão para gerir membros.');
  });
});

describe('SupportDepartmentMembers: remover', () => {
  it('quem foi adicionado à mão sai logo, e só deste departamento', async () => {
    db.tables.support_department_members = [manual('u-ju'), manual('u-ju', 'd2')];
    db.tables.employees = [employee('u-ju', 'Juliana Reis', null)];
    renderMembers();
    await clickRemove('Juliana Reis');
    expect(await screen.findByText(/ainda não tem membros/)).toBeVisible();
    expect(db.tables.support_department_members).toEqual([manual('u-ju', 'd2')]);
  });

  it('quem entra pela ficha pede confirmação; a pessoa sai e os colegas ficam', async () => {
    db.tables.support_department_teams = [teamLink('Marketing e TI'), teamLink('Design')];
    db.tables.support_department_members = [manual('u-ju')];
    db.tables.employees = [
      employee('u-ju', 'Juliana Reis', 'Marketing e TI'),
      employee('u-th', 'Thiago Reis', 'Marketing e TI'),
      employee('u-be', 'Beatriz Vaz', 'Marketing e TI'),
      employee('u-de', 'Dora Melo', 'Design'),
    ];
    renderMembers();
    await clickRemove('Thiago Reis');
    expect((await screen.findByRole('alertdialog')).textContent).toContain('«Marketing e TI»');
    expect(db.writes).toEqual([]);
    await confirmRemove();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ title: 'Thiago Reis removido de Marketing | TI' })
    );
    // Primeiro guarda os colegas, só depois desliga a ficha
    expect(db.writes.map(write => `${write.table}:${write.op}`)).toEqual([
      'support_department_members:upsert',
      'support_department_teams:delete',
      'support_member_emails:delete',
    ]);
    expect(memberIds()).toEqual(['u-be', 'u-ju']);
    // A outra ligação não é tocada: a Dora continua a entrar por ela
    expect(db.tables.support_department_teams).toEqual([teamLink('Design')]);
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Membros de Marketing | TI' })).getAllByRole(
          'listitem'
        )
      ).toHaveLength(3)
    );
  });

  it('quem está à mão e também pela ficha sai mesmo', async () => {
    db.tables.support_department_teams = [teamLink('Marketing e TI')];
    db.tables.support_department_members = [manual('u-ju')];
    db.tables.employees = [employee('u-ju', 'Juliana Reis', 'Marketing e TI')];
    renderMembers();
    await clickRemove('Juliana Reis');
    await confirmRemove();
    expect(await screen.findByText(/ainda não tem membros/)).toBeInTheDocument();
    expect(memberIds()).toEqual([]);
    expect(db.tables.support_department_teams).toEqual([]);
  });

  it('se não conseguir guardar os colegas, não desliga a ficha', async () => {
    db.tables.support_department_teams = [teamLink('Marketing e TI')];
    db.tables.employees = [
      employee('u-th', 'Thiago Reis', 'Marketing e TI'),
      employee('u-be', 'Beatriz Vaz', 'Marketing e TI'),
    ];
    db.errors['support_department_members:upsert'] = { code: 'XX000', message: 'raw' };
    renderMembers();
    await clickRemove('Thiago Reis');
    await confirmRemove();
    await expectErrorToast('Não foi possível guardar. Tente de novo.');
    expect(db.tables.support_department_teams).toEqual([teamLink('Marketing e TI')]);
  });

  it('com a lista da ficha cortada pela BD, recusa em vez de deixar colegas de fora', async () => {
    db.tables.support_department_teams = [teamLink('Marketing e TI')];
    db.tables.employees = [employee('u-th', 'Thiago Reis', 'Marketing e TI')];
    db.employeesCount = 1500;
    renderMembers();
    await clickRemove('Thiago Reis');
    await confirmRemove();
    await expectErrorToast(expect.stringContaining('demasiadas pessoas'));
    expect(db.writes).toEqual([]);
  });

  it('quem não vê todas as empresas só remove os adicionados à mão', async () => {
    permissions.isSuperAdmin = false;
    db.tables.support_department_teams = [teamLink('Marketing e TI')];
    db.tables.support_department_members = [manual('u-ju')];
    db.tables.employees = [
      employee('u-ju', 'Juliana Reis', null),
      employee('u-th', 'Thiago Reis', 'Marketing e TI'),
    ];
    renderMembers();
    expect(await screen.findByRole('button', { name: 'Remover Juliana Reis' })).toBeEnabled();
    expect(screen.getByText('Thiago Reis')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Remover Thiago Reis' })).toBeNull();
  });

  it('apagar sem nenhuma linha (RLS) não anuncia sucesso', async () => {
    db.tables.support_department_members = [manual('u-ju')];
    db.tables.employees = [employee('u-ju', 'Juliana Reis', null)];
    db.blockedDeletes.add('support_department_members');
    renderMembers();
    await clickRemove('Juliana Reis');
    await expectErrorToast('Nada foi alterado: já tinha sido removido ou não tem permissão.');
    expect(toast).toHaveBeenCalledTimes(1);
  });
});

describe('SupportDepartmentMembers: email de notificação', () => {
  beforeEach(() => {
    db.tables.employees = [
      employee('u-ju', 'Juliana Reis', null, { email: 'juliana@x.pt' }),
      employee('u-th', 'Thiago Reis', null, { email: 'thiago@x.pt' }),
    ];
    db.tables.support_department_members = [manual('u-ju')];
    db.tables.accesses = [
      mailbox('juliana.reis@empresa.pt', { name: 'Juliana Reis', user_id: 'u-ju' }),
      mailbox('marketing@empresa.pt', null, ['u-ju']),
      mailbox('rh@empresa.pt', null),
      mailbox('utilizador-sem-email', { name: 'Juliana Reis', user_id: 'u-ju' }),
    ];
  });
  const emailNames = async () =>
    within(await screen.findByRole('list', { name: 'Emails' }))
      .getAllByRole('button')
      .map(button => button.querySelector('span')?.textContent);

  it('mostra quem não tem e puxa os emails ligados à pessoa: ficha, caixa dela e partilhadas', async () => {
    renderMembers();
    expect(await screen.findByText('Sem email de notificação')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Escolher email de Juliana Reis' }));
    expect(await emailNames()).toEqual([
      'juliana.reis@empresa.pt',
      'juliana@x.pt',
      'marketing@empresa.pt',
    ]);
    await pickEmail('marketing@empresa.pt');
    expect(await screen.findByText('Avisos para marketing@empresa.pt')).toBeVisible();
    expect(memberEmails()).toEqual([['u-ju', 'marketing@empresa.pt']]);
  });

  it('muda para outro email do sistema, procurado por endereço ou nome', async () => {
    db.tables.support_member_emails = [{ ...manual('u-ju'), email: 'juliana@x.pt' }];
    renderMembers();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Mudar email de Juliana Reis' })
    );
    const search = screen.getByLabelText('Procurar email de notificação de Juliana Reis');
    await userEvent.type(search, 'thiago');
    expect(await emailNames()).toEqual(['thiago@x.pt']);
    await userEvent.clear(search);
    await userEvent.type(search, 'rh@');
    await pickEmail('rh@empresa.pt');
    await waitFor(() => expect(memberEmails()).toEqual([['u-ju', 'rh@empresa.pt']]));
  });

  it('quem sai perde o email escolhido; o dos outros departamentos fica', async () => {
    const other = { ...manual('u-ju', 'd2'), email: 'rh@empresa.pt' };
    db.tables.support_member_emails = [{ ...manual('u-ju'), email: 'juliana@x.pt' }, other];
    renderMembers();
    await clickRemove('Juliana Reis');
    expect(await screen.findByText(/ainda não tem membros/)).toBeVisible();
    expect(db.tables.support_member_emails).toEqual([other]);
  });

  it('se só o email falhar ao adicionar, diz que a pessoa entrou e falta o email', async () => {
    db.errors['support_member_emails:upsert'] = { code: 'XX000', message: 'raw' };
    renderMembers();
    await userEvent.type(await screen.findByLabelText('Adicionar pessoa a Marketing | TI'), 'thi');
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar Thiago Reis' }));
    await pickEmail('thiago@x.pt');
    await expectErrorToast(expect.stringContaining('A pessoa foi adicionada'));
    expect(memberIds()).toEqual(['u-ju', 'u-th']);
  });

  it('se os emails falharem, os membros continuam a ver-se e a poder sair', async () => {
    db.errors['support_member_emails:select'] = { code: '42P01', message: 'raw' };
    renderMembers();
    expect(
      await screen.findByText('Não foi possível carregar os emails de notificação.')
    ).toBeVisible();
    await clickRemove('Juliana Reis');
    expect(await screen.findByText(/ainda não tem membros/)).toBeVisible();
  });
});

describe('SupportDepartmentMembers: entrada automática pela ficha', () => {
  it('liga e desliga um departamento da ficha', async () => {
    db.tables.employees = [employee('u-th', 'Thiago Reis', 'Desenvolvimento')];
    renderMembers();
    await userEvent.click(await screen.findByText(/Entrada automática pela ficha: desligada/));
    await userEvent.selectOptions(
      await screen.findByLabelText('Ligar departamento da ficha a Marketing | TI'),
      'Desenvolvimento'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ligar' }));
    expect(within(await memberList()).getByText('Thiago Reis')).toBeVisible();
    expect(db.tables.support_department_teams).toEqual([teamLink('Desenvolvimento')]);

    await userEvent.click(screen.getByRole('button', { name: 'Desligar Desenvolvimento' }));
    // Tira o acesso a pessoas: diz a quantas e só avança depois de confirmar
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog.textContent).toContain('1 pessoa da lista deixa de responder');
    expect(db.tables.support_department_teams).toEqual([teamLink('Desenvolvimento')]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Desligar' }));
    expect(await screen.findByText(/ainda não tem membros/)).toBeVisible();
    expect(db.tables.support_department_teams).toEqual([]);
  });
});
