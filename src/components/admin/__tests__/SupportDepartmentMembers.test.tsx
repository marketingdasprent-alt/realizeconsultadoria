import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SupportDepartmentMembers from '../SupportDepartmentMembers';

interface Result {
  data?: unknown;
  error?: unknown;
}

// Cada tabela devolve o que o teste escolher; o construtor aceita qualquer cadeia de filtros.
const db = vi.hoisted(() => ({
  results: {} as Record<string, Result>,
  calls: [] as { table: string; method: string; args: unknown[] }[],
}));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@/integrations/supabase/client', () => {
  const builder = (table: string) => {
    const proxy: Record<string, unknown> = {};
    const chain = new Proxy(proxy, {
      get(_target, method: string) {
        if (method === 'then') {
          const key = `${table}`;
          const result = db.results[key] ?? { data: [], error: null };
          return (resolve: (value: Result) => unknown) => resolve({ error: null, ...result });
        }
        return (...args: unknown[]) => {
          db.calls.push({ table, method, args });
          return chain;
        };
      },
    });
    return chain;
  };
  return { supabase: { from: builder } };
});
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u-admin' } }) }));

const renderMembers = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
    >
      <SupportDepartmentMembers departmentId="d1" departmentName="Marketing" />
    </QueryClientProvider>
  );

beforeEach(() => {
  db.calls = [];
  toast.mockClear();
  db.results = {
    companies: { data: [{ id: 'c1', name: 'DASP' }] },
    support_department_members: { data: [] },
    employees: { data: [] },
    support_department_teams: { data: [] },
  };
});

describe('SupportDepartmentMembers', () => {
  it('sem membros diz que ainda ninguém lá está', async () => {
    renderMembers();
    expect(await screen.findByText(/Ainda ninguém/)).toBeInTheDocument();
  });

  it('mostra erro ao carregar em vez de uma lista vazia', async () => {
    db.results.support_department_members = { error: { code: '42501', message: 'rls' } };
    renderMembers();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Não foi possível carregar/);
    expect(screen.queryByText(/Ainda ninguém/)).toBeNull();
  });

  it('lista os membros com a empresa e conta sem ficha continua removível', async () => {
    db.results.support_department_members = { data: [{ user_id: 'u-ju' }, { user_id: 'u-x' }] };
    db.results.employees = {
      data: [{ user_id: 'u-ju', name: 'Juliana Reis', company_id: 'c1' }],
    };
    renderMembers();
    const list = await screen.findByRole('list', { name: 'Membros de Marketing' });
    expect(within(list).getByText('Juliana Reis')).toBeInTheDocument();
    expect(within(list).getByText(/DASP/)).toBeInTheDocument();
    expect(within(list).getByText('Conta sem ficha')).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: 'Remover Conta sem ficha' })).toBeEnabled();
  });

  it('só pesquisa a partir de 2 letras e não oferece quem já é membro', async () => {
    db.results.support_department_members = { data: [{ user_id: 'u-ju' }] };
    db.results.employees = {
      data: [
        { user_id: 'u-ju', name: 'Juliana Reis', company_id: 'c1' },
        { user_id: 'u-jo', name: 'João Reis', company_id: 'c1' },
      ],
    };
    const user = userEvent.setup();
    renderMembers();
    await screen.findByRole('list', { name: 'Membros de Marketing' });
    const search = screen.getByLabelText('Adicionar pessoa a Marketing');
    await user.type(search, 'j');
    expect(screen.queryByRole('list', { name: 'Resultados' })).toBeNull();
    await user.type(search, 'u');
    const results = await screen.findByRole('list', { name: 'Resultados' });
    // Juliana já é membro: só João pode ser adicionado
    expect(within(results).queryByRole('button', { name: 'Adicionar Juliana Reis' })).toBeNull();
    expect(within(results).getByRole('button', { name: 'Adicionar João Reis' })).toBeEnabled();
  });

  it('escapa % _ e \\ no nome pesquisado', async () => {
    const user = userEvent.setup();
    renderMembers();
    await user.type(screen.getByLabelText('Adicionar pessoa a Marketing'), '5%_\\');
    await waitFor(() =>
      expect(db.calls.some(c => c.method === 'ilike' && c.args[1] === '%5\\%\\_\\\\%')).toBe(true)
    );
  });

  it('adicionar grava o membro com quem o adicionou e avisa', async () => {
    db.results.employees = { data: [{ user_id: 'u-jo', name: 'João Reis', company_id: 'c1' }] };
    const user = userEvent.setup();
    renderMembers();
    await user.type(screen.getByLabelText('Adicionar pessoa a Marketing'), 'jo');
    await user.click(await screen.findByRole('button', { name: 'Adicionar João Reis' }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ title: 'João Reis adicionado a Marketing' })
    );
    expect(
      db.calls.find(c => c.table === 'support_department_members' && c.method === 'insert')?.args[0]
    ).toEqual({ support_department_id: 'd1', user_id: 'u-jo', created_by: 'u-admin' });
  });

  it('falha ao adicionar: mensagem clara, sem texto cru da BD', async () => {
    db.results.employees = { data: [{ user_id: 'u-jo', name: 'João Reis', company_id: 'c1' }] };
    const user = userEvent.setup();
    renderMembers();
    await user.type(screen.getByLabelText('Adicionar pessoa a Marketing'), 'jo');
    // A mesma tabela serve a leitura (vazia) e a escrita: o erro só chega ao inserir.
    db.results.support_department_members = { data: [], error: { code: '42501', message: 'raw' } };
    await user.click(await screen.findByRole('button', { name: 'Adicionar João Reis' }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Sem permissão para gerir membros.',
          variant: 'destructive',
        })
      )
    );
  });

  it('mostra quem responde pela ficha, sem remoção, e não repete quem já é membro', async () => {
    db.results.support_department_teams = { data: [{ department: 'Marketing e TI' }] };
    db.results.support_department_members = { data: [{ user_id: 'u-ju' }] };
    db.results.employees = {
      data: [
        { user_id: 'u-ju', name: 'Juliana Reis', company_id: 'c1', department: 'Marketing e TI' },
        { user_id: 'u-th', name: 'Thiago Reis', company_id: 'c1', department: 'Marketing e TI' },
      ],
    };
    renderMembers();
    const list = await screen.findByRole('list', { name: 'Membros de Marketing' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText('pela ficha: Marketing e TI')).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: 'Remover Juliana Reis' })).toBeEnabled();
    expect(within(list).queryByRole('button', { name: 'Remover Thiago Reis' })).toBeNull();
  });

  it('departamento da ficha ligado mas sem ninguém diz porquê', async () => {
    db.results.support_department_teams = { data: [{ department: 'Desenvolvimento' }] };
    renderMembers();
    expect(await screen.findByText(/não tem colaboradores ativos com conta/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desligar Desenvolvimento' })).toBeEnabled();
  });

  it('liga um departamento da ficha existente', async () => {
    db.results.employees = {
      data: [{ user_id: 'u-th', name: 'Thiago', company_id: 'c1', department: 'Marketing e TI' }],
    };
    const user = userEvent.setup();
    renderMembers();
    const select = await screen.findByLabelText('Ligar departamento da ficha a Marketing');
    await user.selectOptions(select, 'Marketing e TI');
    await user.click(screen.getByRole('button', { name: 'Ligar' }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: 'Departamento «Marketing e TI» ligado a Marketing',
      })
    );
    expect(
      db.calls.find(c => c.table === 'support_department_teams' && c.method === 'insert')?.args[0]
    ).toEqual({ support_department_id: 'd1', department: 'Marketing e TI' });
  });

  it('desliga um departamento da ficha', async () => {
    db.results.support_department_teams = { data: [{ department: 'Desenvolvimento' }] };
    const user = userEvent.setup();
    renderMembers();
    await user.click(await screen.findByRole('button', { name: 'Desligar Desenvolvimento' }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: 'Departamento «Desenvolvimento» desligado de Marketing',
      })
    );
    expect(
      db.calls.some(c => c.table === 'support_department_teams' && c.method === 'delete')
    ).toBe(true);
  });

  it('procura a equipa da ficha só dos departamentos ligados, ativos e com conta', async () => {
    db.results.support_department_teams = { data: [{ department: 'Marketing e TI' }] };
    renderMembers();
    await screen.findByText(/Ainda ninguém/);
    const filters = db.calls.filter(c => c.table === 'employees');
    expect(
      filters.some(c => c.method === 'in' && (c.args[1] as string[])[0] === 'Marketing e TI')
    ).toBe(true);
    expect(
      filters.some(c => c.method === 'eq' && c.args[0] === 'is_active' && c.args[1] === true)
    ).toBe(true);
  });

  it('desligar sem nenhuma linha apagada (RLS) não anuncia sucesso', async () => {
    db.results.support_department_teams = { data: [{ department: 'Desenvolvimento' }] };
    const user = userEvent.setup();
    renderMembers();
    const button = await screen.findByRole('button', { name: 'Desligar Desenvolvimento' });
    db.results.support_department_teams = { data: [] };
    await user.click(button);
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Erro', variant: 'destructive' })
      )
    );
    expect(toast).not.toHaveBeenCalledWith({
      title: 'Departamento «Desenvolvimento» desligado de Marketing',
    });
  });

  it('falha a carregar a ficha: avisa em vez de dizer que ninguém lá está', async () => {
    db.results.support_department_teams = { data: [{ department: 'Marketing e TI' }] };
    db.results.employees = { error: { code: '42501', message: 'rls' } };
    renderMembers();
    // Sem membros à mão a tabela employees só é lida pela ficha, por isso só ela falha.
    expect(await screen.findByText(/quem vem pela ficha/)).toBeInTheDocument();
    expect(screen.queryByText(/Ainda ninguém/)).toBeNull();
  });
});
