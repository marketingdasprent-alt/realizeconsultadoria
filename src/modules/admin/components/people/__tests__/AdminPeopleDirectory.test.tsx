import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DirectoryEmployee } from '../../../services/employeeService';

// As listas (Radix Select) usam APIs do browser que o jsdom não tem.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

// O que interessa é a lista, as marcas e as ações; o resto das peças tem os seus testes.
const mocks = vi.hoisted(() => ({
  permissions: {
    isLoading: false,
    canView: (_key: string): boolean => true,
    canExecuteTopic: (_key: string, _topic: string): boolean => true,
    canExecuteTopicFor: (_key: string, _topic: string, _id: string): boolean => true,
    scopeOf: (_key: string, _kind: string): string => 'all',
    teamEmployeeIds: new Set<string>(),
    ownEmployeeIds: [] as string[],
  },
  scope: {
    ids: null as Set<string> | null,
    label: 'Todas',
    hasChoice: false,
    singleCompanyId: null as string | null,
    isLoading: false,
    scope: 'all',
    setScope: vi.fn(),
    companies: [] as Array<{ id: string; name: string }>,
    groups: [] as Array<{ id: string; name: string; companyIds: string[] }>,
  },
  people: {
    data: undefined as DirectoryEmployee[] | undefined,
    isPending: false,
    isPlaceholderData: false,
    isError: false,
    refetch: vi.fn(),
  },
  chat: {
    colleagues: [] as Array<Record<string, unknown>>,
    isLoading: false,
  },
  deletion: {
    target: null as null | { employeeId: string; name: string },
    setTarget: vi.fn(),
    isDeleting: false,
    confirm: vi.fn(),
  },
  openChat: vi.fn(),
}));

vi.mock('@/hooks/useAdminPermissions', () => ({ useAdminPermissions: () => mocks.permissions }));
vi.mock('../../../context/CompanyScopeContext', () => ({
  useCompanyScope: () => mocks.scope,
  CompanyScopeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('../../../hooks/useAdminPeople', () => ({
  ADMIN_PEOPLE_KEY: ['admin', 'people-directory'],
  useAdminPeople: () => mocks.people,
}));
vi.mock('../../../hooks/useEmployeeAvatars', () => ({ useEmployeeAvatars: () => () => null }));
vi.mock('../../../hooks/useEmployeeDeletion', () => ({
  useEmployeeDeletion: () => mocks.deletion,
}));
vi.mock('@/modules/social/hooks/useDirectory', () => ({ useDirectory: () => mocks.chat }));
vi.mock('@/modules/social/hooks/useOpenChat', () => ({ useOpenChat: () => mocks.openChat }));
vi.mock('@/modules/messenger/context/useMessengerApi', () => ({
  useOptionalMessenger: () => null,
}));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({
    user: { userId: 'u-eu', companyId: 'c1', name: 'Eu' },
    basePath: '/colaborador',
  }),
}));
vi.mock('@/modules/workspace/components/UserAvatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span aria-hidden>{name.slice(0, 1)}</span>,
}));
vi.mock('@/modules/workspace/components/WorkspacePage', () => ({
  WorkspacePage: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/modules/workspace/components/PersonAccessDialog', () => ({
  PersonAccessDialog: () => null,
}));
vi.mock('@/modules/workspace/lib/personAccessQuery', () => ({ prefetchPersonAccess: vi.fn() }));
vi.mock('@/modules/social/components/ColleaguesDirectory', () => ({
  ColleaguesDirectory: () => <div>diretório de colegas</div>,
}));

vi.mock('../AdminPeopleTable', () => ({ default: () => <div>tabela de gestão</div> }));

import AdminPeopleDirectory from '../AdminPeopleDirectory';

const emp = (over: Partial<DirectoryEmployee> & { id: string }): DirectoryEmployee => ({
  user_id: `u-${over.id}`,
  name: `Pessoa ${over.id}`,
  position: 'Cargo',
  department: 'Vendas',
  company_id: 'c1',
  is_active: true,
  companies: { name: 'Acme' },
  ...over,
});

const Where = () => {
  const location = useLocation();
  return <div data-testid="onde">{location.pathname + location.search}</div>;
};

const renderPage = (url = '/colaborador/pessoas') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/colaborador/pessoas" element={<AdminPeopleDirectory />} />
          <Route path="*" element={<div>destino</div>} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );

describe('AdminPeopleDirectory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permissions.isLoading = false;
    mocks.permissions.canView = () => true;
    mocks.permissions.canExecuteTopic = () => true;
    mocks.permissions.canExecuteTopicFor = () => true;
    mocks.permissions.scopeOf = () => 'all';
    mocks.permissions.teamEmployeeIds = new Set();
    mocks.permissions.ownEmployeeIds = [];
    mocks.scope.ids = null;
    mocks.scope.hasChoice = false;
    mocks.scope.singleCompanyId = null;
    mocks.scope.label = 'Todas';
    mocks.scope.scope = 'all';
    mocks.scope.companies = [];
    mocks.scope.groups = [];
    mocks.people.data = [
      emp({ id: 'a', name: 'Ana', user_id: 'u-a' }),
      emp({ id: 'b', name: 'Rui', is_active: false }),
      emp({ id: 'c', name: 'Sem Conta', user_id: null }),
      emp({ id: 'd', name: 'Eu Próprio', user_id: 'u-eu' }),
    ];
    mocks.people.isPending = false;
    mocks.people.isPlaceholderData = false;
    mocks.people.isError = false;
    mocks.chat.colleagues = [
      {
        userId: 'u-a',
        employeeId: 'a',
        name: 'Ana',
        position: null,
        department: null,
        email: null,
      },
    ];
    mocks.chat.isLoading = false;
    mocks.deletion.target = null;
  });

  it('sem o módulo Colaboradores mostra o Diretório de colegas', () => {
    mocks.permissions.canView = () => false;
    renderPage();
    expect(screen.getByText('diretório de colegas')).toBeInTheDocument();
    expect(screen.queryByText('Novo colaborador')).not.toBeInTheDocument();
  });

  it('mostra todas as fichas, com as marcas «Inativo» e «Sem conta» e o «(eu)»', () => {
    renderPage();
    for (const name of ['Ana', 'Rui', 'Sem Conta', 'Eu Próprio']) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    expect(screen.getByRole('region', { name: /Inativos/ })).toBeInTheDocument();
    expect(screen.getByText('Sem conta')).toBeInTheDocument();
    expect(screen.getByText('(eu)')).toBeInTheDocument();
    expect(screen.getByText(/3 ativos · 1 inativo(?!s)/)).toBeInTheDocument();
  });

  it('o cartão abre a ficha pelo id da ficha', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /Ana/ })).toHaveAttribute(
      'href',
      '/colaborador/pessoas/ficha/a'
    );
  });

  describe('administrador só por grupo (a base só deixa ler a própria ficha)', () => {
    beforeEach(() => {
      mocks.people.data = [emp({ id: 'd', name: 'Eu Próprio', user_id: 'u-eu' })];
      mocks.chat.colleagues = [
        { userId: 'u-a', employeeId: 'a', name: 'Ana', position: null, department: null },
        { userId: 'u-b', employeeId: 'b', name: 'Rui', position: null, department: null },
      ];
    });

    it('continua a ver os colegas, com Mensagem e ligação ao perfil de colega', async () => {
      renderPage();
      expect(screen.getByText('Ana')).toBeInTheDocument();
      expect(screen.getByText('Rui')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Ana/ })).toHaveAttribute(
        'href',
        '/colaborador/pessoas/u-a'
      );
      await userEvent.click(screen.getByLabelText('Mensagem para Rui'));
      expect(mocks.openChat).toHaveBeenCalledWith('u-b');
    });

    it('a própria ficha continua a abrir a ficha', () => {
      renderPage();
      expect(screen.getByRole('link', { name: /Eu Próprio/ })).toHaveAttribute(
        'href',
        '/colaborador/pessoas/ficha/d'
      );
    });

    it('um colega sem ficha lida não tem menu de gestão (nem Eliminar)', () => {
      renderPage();
      fireEvent.contextMenu(screen.getByText('Ana'));
      expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    });
  });

  it('só há botão de Mensagem para quem está no chat e não é o próprio', () => {
    renderPage();
    expect(screen.getByLabelText('Mensagem para Ana')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mensagem para Rui')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mensagem para Eu Próprio')).not.toBeInTheDocument();
  });

  it('«Novo colaborador» só com permissão de criar, e leva a empresa escolhida', async () => {
    mocks.scope.singleCompanyId = 'c9';
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /Novo colaborador/ }));
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/novo?empresa=c9');
  });

  it('sem permissão de criar não há «Novo colaborador»', () => {
    mocks.permissions.canExecuteTopic = () => false;
    renderPage();
    expect(screen.queryByRole('button', { name: /Novo colaborador/ })).not.toBeInTheDocument();
  });

  it('a pesquisa filtra por nome', async () => {
    renderPage();
    await userEvent.type(screen.getByPlaceholderText('Nome, cargo ou departamento'), 'rui');
    expect(screen.getByText('Rui')).toBeInTheDocument();
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
  });

  it('com a lista a falhar, mostra os colegas do chat e deixa tentar outra vez', async () => {
    mocks.people.data = undefined;
    mocks.people.isError = true;
    renderPage();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.queryByText('Rui')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
    expect(mocks.people.refetch).toHaveBeenCalled();
  });

  it('Eliminar pede confirmação antes de apagar (guarda a ficha escolhida)', async () => {
    renderPage();
    fireEvent.contextMenu(screen.getByText('Ana'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Eliminar/ }));
    await waitFor(() =>
      expect(mocks.deletion.setTarget).toHaveBeenCalledWith({ employeeId: 'a', name: 'Ana' })
    );
    expect(mocks.deletion.confirm).not.toHaveBeenCalled();
  });

  it('sem permissão para eliminar a ficha, o menu não tem Eliminar', async () => {
    mocks.permissions.canExecuteTopicFor = () => false;
    renderPage();
    fireEvent.contextMenu(screen.getByText('Ana'));
    expect(await screen.findByRole('menuitem', { name: /Ver ficha/ })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Eliminar/ })).not.toBeInTheDocument();
  });

  it('o próprio não tem Eliminar mesmo com permissão', async () => {
    renderPage();
    fireEvent.contextMenu(screen.getByText('Eu Próprio'));
    expect(await screen.findByRole('menuitem', { name: /Ver ficha/ })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Eliminar/ })).not.toBeInTheDocument();
  });

  it('com alcance «equipa» só mostra a equipa', () => {
    mocks.permissions.scopeOf = () => 'team';
    mocks.permissions.teamEmployeeIds = new Set(['a']);
    renderPage();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.queryByText('Rui')).not.toBeInTheDocument();
  });

  it('mostra a empresa em cada cartão só quando se veem várias', () => {
    mocks.people.data = [
      emp({ id: 'a', name: 'Ana', company_id: 'c1', companies: { name: 'Acme' } }),
      emp({ id: 'b', name: 'Rui', company_id: 'c2', companies: { name: 'Beta' } }),
    ];
    renderPage();
    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByText('Beta')).toBeInTheDocument();
  });

  it('com uma só empresa não repete o nome da empresa nos cartões', () => {
    renderPage();
    expect(screen.queryByText('Acme')).not.toBeInTheDocument();
  });

  it('com alcance «equipa» o administrador continua a ver a sua própria ficha', () => {
    mocks.permissions.scopeOf = () => 'team';
    mocks.permissions.teamEmployeeIds = new Set(['a']);
    mocks.permissions.ownEmployeeIds = ['d'];
    renderPage();
    expect(screen.getByText('Eu Próprio')).toBeInTheDocument();
    expect(screen.queryByText('Rui')).not.toBeInTheDocument();
  });

  it('a ficha própria (conta unificada) nunca tem Eliminar', async () => {
    mocks.permissions.ownEmployeeIds = ['a'];
    renderPage();
    expect(screen.getAllByText('(eu)')).toHaveLength(2);
    fireEvent.contextMenu(screen.getByText('Ana'));
    expect(await screen.findByRole('menuitem', { name: /Ver ficha/ })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Eliminar/ })).not.toBeInTheDocument();
  });

  it('com várias empresas há filtro de empresa, que muda o âmbito', async () => {
    mocks.scope.hasChoice = true;
    mocks.scope.companies = [
      { id: 'c1', name: 'Acme' },
      { id: 'c2', name: 'Beta' },
    ];
    mocks.scope.groups = [{ id: 'g1', name: 'Grupo X', companyIds: ['c1', 'c2'] }];
    renderPage();
    const company = screen.getByRole('combobox', { name: 'Empresa' });
    expect(company).toHaveTextContent('Todas as empresas');
    await userEvent.click(company);
    await userEvent.click(await screen.findByRole('option', { name: 'Beta' }));
    expect(mocks.scope.setScope).toHaveBeenCalledWith('c:c2');
    await userEvent.click(screen.getByRole('combobox', { name: 'Empresa' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Grupo X' }));
    expect(mocks.scope.setScope).toHaveBeenCalledWith('g:g1');
  });

  it('com uma só empresa não há filtro de empresa', () => {
    renderPage();
    expect(screen.queryByRole('combobox', { name: 'Empresa' })).not.toBeInTheDocument();
  });

  it('enquanto nada chegou mostra «a carregar» e não «nenhum colega»', () => {
    mocks.people.data = undefined;
    mocks.people.isPending = true;
    mocks.chat.colleagues = [];
    mocks.chat.isLoading = true;
    renderPage();
    expect(screen.getByRole('status', { name: 'A carregar' })).toBeInTheDocument();
    expect(screen.queryByText('Nenhum colega encontrado.')).not.toBeInTheDocument();
  });

  it('com o chat vazio e as fichas ainda a chegar mostra «a carregar», não «nenhum colega»', () => {
    mocks.people.data = undefined;
    mocks.people.isPending = true;
    mocks.chat.colleagues = [];
    mocks.chat.isLoading = false;
    renderPage();
    expect(screen.getByRole('status', { name: 'A carregar' })).toBeInTheDocument();
    expect(screen.queryByText('Nenhum colega encontrado.')).not.toBeInTheDocument();
  });

  it('a pesquisa tem nome acessível e os filtros indicam o estado', () => {
    mocks.people.data = [
      emp({ id: 'a', name: 'Ana', department: 'Vendas' }),
      emp({ id: 'b', name: 'Rui', department: 'Finanças' }),
    ];
    renderPage();
    expect(screen.getByRole('textbox', { name: 'Pesquisar colaboradores' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Departamento' })).toHaveTextContent(
      'Todos os departamentos'
    );
  });

  it('os inativos ficam numa secção própria, depois dos ativos', () => {
    mocks.people.data = [
      emp({ id: 'a', name: 'Ana' }),
      emp({ id: 'b', name: 'Rui', is_active: false }),
    ];
    renderPage();
    const section = screen.getByRole('region', { name: /Inativos/ });
    expect(section).toHaveTextContent('Rui');
    expect(section).not.toHaveTextContent('Ana');
  });

  it('abre nos cartões e a tabela só carrega quando se pede', () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Cartões' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Tabela' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('tabela de gestão')).not.toBeInTheDocument();
  });

  it('«Tabela» mostra a lista de gestão, guarda a vista no endereço e esconde os cartões', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Tabela' }));
    expect(await screen.findByText('tabela de gestão')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas?vista=tabela');
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Pesquisar colaboradores' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Novo colaborador/ })).toBeInTheDocument();
  });

  it('abrir com ?vista=tabela mostra logo a tabela; «Cartões» volta e limpa o endereço', async () => {
    renderPage('/colaborador/pessoas?vista=tabela');
    expect(await screen.findByText('tabela de gestão')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cartões' }));
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent(/^\/colaborador\/pessoas$/);
  });

  it('na tabela, «Novo colaborador» leva a empresa do filtro da tabela', async () => {
    mocks.scope.companies = [
      { id: 'c1', name: 'Acme' },
      { id: 'c2', name: 'Beta' },
    ];
    renderPage('/colaborador/pessoas?vista=tabela&empresa=c2');
    await userEvent.click(await screen.findByRole('button', { name: /Novo colaborador/ }));
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/novo?empresa=c2');
  });

  it('na tabela ignora uma empresa do filtro que não existe', async () => {
    renderPage('/colaborador/pessoas?vista=tabela&empresa=desconhecida');
    await userEvent.click(await screen.findByRole('button', { name: /Novo colaborador/ }));
    expect(screen.getByTestId('onde')).toHaveTextContent(/^\/colaborador\/pessoas\/novo$/);
  });

  it('voltar aos cartões deixa os filtros da tabela; carregar na vista atual não faz nada', async () => {
    renderPage('/colaborador/pessoas?vista=tabela&q=ana&status=all');
    await screen.findByText('tabela de gestão');
    await userEvent.click(screen.getByRole('button', { name: 'Tabela' }));
    expect(screen.getByTestId('onde')).toHaveTextContent('vista=tabela&q=ana&status=all');
    await userEvent.click(screen.getByRole('button', { name: 'Cartões' }));
    expect(screen.getByTestId('onde')).toHaveTextContent(/^\/colaborador\/pessoas$/);
  });
});
