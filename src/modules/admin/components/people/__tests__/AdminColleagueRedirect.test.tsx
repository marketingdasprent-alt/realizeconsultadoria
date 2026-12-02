import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  canView: true,
  canViewFor: true,
  permissionsLoading: false,
  directoryLoading: false,
  people: new Map<string, { employeeId: string }>(),
  // Fichas que a base deixou ler
  records: [] as { id: string; user_id: string | null }[],
  recordsPending: false,
  recordsEnabled: null as boolean | null,
}));

vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    isLoading: state.permissionsLoading,
    canView: () => state.canView,
    canViewTopicFor: () => state.canViewFor,
  }),
}));
vi.mock('../../../hooks/usePersonRecords', () => ({
  usePersonRecords: (userId: string, enabled: boolean) => {
    state.recordsEnabled = enabled;
    return {
      data: state.recordsPending ? undefined : state.records.filter(row => row.user_id === userId),
      isPending: state.recordsPending,
      isError: false,
    };
  },
}));
vi.mock('@/modules/social/hooks/useDirectory', () => ({
  useDirectory: () => ({ byId: state.people, isLoading: state.directoryLoading }),
}));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ user: { userId: 'u-eu' } }),
}));
vi.mock('@/modules/social/pages/ColleagueProfilePage', () => ({
  default: () => <div>perfil de colega</div>,
}));

import AdminColleagueRedirect from '../AdminColleagueRedirect';

const Where = () => {
  const location = useLocation();
  return <div data-testid="onde">{location.pathname + location.search}</div>;
};

const renderAt = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/colaborador/pessoas/:userId" element={<AdminColleagueRedirect />} />
          <Route path="*" element={<div>ficha</div>} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );

describe('AdminColleagueRedirect', () => {
  beforeEach(() => {
    state.canView = true;
    state.canViewFor = true;
    state.permissionsLoading = false;
    state.directoryLoading = false;
    state.people = new Map([['u1', { employeeId: 'e1' }]]);
    state.records = [{ id: 'e1', user_id: 'u1' }];
    state.recordsPending = false;
    state.recordsEnabled = null;
  });

  it('leva o administrador com o módulo à ficha da pessoa, mantendo o separador pedido', () => {
    renderAt('/colaborador/pessoas/u1?tab=documentos#x');
    expect(screen.getByTestId('onde')).toHaveTextContent(
      '/colaborador/pessoas/ficha/e1?tab=documentos'
    );
  });

  it('sem permissão para ver essa ficha (ex.: fora da equipa) fica o perfil de colega', () => {
    state.canViewFor = false;
    renderAt('/colaborador/pessoas/u1');
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/u1');
  });

  it('o próprio fica no perfil de colega', () => {
    state.people = new Map([['u-eu', { employeeId: 'e9' }]]);
    state.records = [{ id: 'e9', user_id: 'u-eu' }];
    renderAt('/colaborador/pessoas/u-eu');
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
  });

  it('uma pessoa fora do diretório fica no perfil de colega', () => {
    renderAt('/colaborador/pessoas/desconhecido');
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
  });

  it('administrador só por grupo: a base só deixou ler a própria ficha, a pessoa fica no perfil de colega', () => {
    state.records = [{ id: 'e-eu', user_id: 'u-eu' }];
    renderAt('/colaborador/pessoas/u1');
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/u1');
  });

  it('com várias fichas da mesma conta, vai à do chat', () => {
    state.records = [
      { id: 'e0', user_id: 'u1' },
      { id: 'e1', user_id: 'u1' },
    ];
    renderAt('/colaborador/pessoas/u1');
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/ficha/e1');
  });

  it('sem o módulo Colaboradores nem pede as fichas e fica o perfil de colega', () => {
    state.canView = false;
    renderAt('/colaborador/pessoas/u1');
    expect(state.recordsEnabled).toBe(false);
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
  });

  it('enquanto as fichas carregam não decide nada', () => {
    state.recordsPending = true;
    renderAt('/colaborador/pessoas/u1');
    expect(screen.queryByText('perfil de colega')).not.toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/u1');
  });

  it('enquanto carrega não decide nada', () => {
    state.directoryLoading = true;
    renderAt('/colaborador/pessoas/u1');
    expect(screen.queryByText('perfil de colega')).not.toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/u1');
  });
});
