import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DirectoryEmployee } from '../../../services/employeeService';

// O que interessa é a lista, as marcas e as ações; o resto das peças tem os seus testes.
const mocks = vi.hoisted(() => ({
  permissions: {
    isLoading: false,
    canView: (_key: string): boolean => true,
    canExecuteTopic: (_key: string, _topic: string): boolean => true,
    canExecuteTopicFor: (_key: string, _topic: string, _id: string): boolean => true,
    scopeOf: (_key: string, _kind: string): string => 'all',
    teamEmployeeIds: new Set<string>(),
  },
  scope: {
    ids: null as Set<string> | null,
    label: 'Todas',
    hasChoice: false,
    singleCompanyId: null as string | null,
    isLoading: false,
  },
  people: {
    data: undefined as DirectoryEmployee[] | undefined,
    isLoading: false,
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
vi.mock('../../../context/CompanyScopeContext', () => ({ useCompanyScope: () => mocks.scope }));
vi.mock('../../../hooks/useAdminPeople', () => ({ useAdminPeople: () => mocks.people }));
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
  useWorkspace: () => ({ user: { userId: 'u-eu', companyId: 'c1', name: 'Eu' } }),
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
vi.mock('@/components/admin/CompanyScopeNotice', () => ({ CompanyScopeNotice: () => null }));
vi.mock('@/modules/social/components/ColleaguesDirectory', () => ({
  ColleaguesDirectory: () => <div>diretório de colegas</div>,
}));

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

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/colaborador/pessoas']}>
      <Routes>
        <Route path="/colaborador/pessoas" element={<AdminPeopleDirectory />} />
        <Route path="*" element={<div>destino</div>} />
      </Routes>
      <Where />
    </MemoryRouter>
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
    mocks.scope.ids = null;
    mocks.scope.hasChoice = false;
    mocks.scope.singleCompanyId = null;
    mocks.scope.label = 'Todas';
    mocks.people.data = [
      emp({ id: 'a', name: 'Ana', user_id: 'u-a' }),
      emp({ id: 'b', name: 'Rui', is_active: false }),
      emp({ id: 'c', name: 'Sem Conta', user_id: null }),
      emp({ id: 'd', name: 'Eu Próprio', user_id: 'u-eu' }),
    ];
    mocks.people.isLoading = false;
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
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.getByText('Sem conta')).toBeInTheDocument();
    expect(screen.getByText('(eu)')).toBeInTheDocument();
    expect(screen.getByText(/3 ativos · 1 inativos/)).toBeInTheDocument();
  });

  it('o cartão abre a ficha pelo id da ficha', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /Ana/ })).toHaveAttribute(
      'href',
      '/colaborador/pessoas/ficha/a'
    );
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
});
