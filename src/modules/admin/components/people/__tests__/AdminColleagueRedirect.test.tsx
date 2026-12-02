import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  canView: true,
  canViewFor: true,
  permissionsLoading: false,
  directoryLoading: false,
  people: new Map<string, { employeeId: string }>(),
}));

vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    isLoading: state.permissionsLoading,
    canView: () => state.canView,
    canViewTopicFor: () => state.canViewFor,
  }),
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
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/colaborador/pessoas/:userId" element={<AdminColleagueRedirect />} />
        <Route path="*" element={<div>ficha</div>} />
      </Routes>
      <Where />
    </MemoryRouter>
  );

describe('AdminColleagueRedirect', () => {
  beforeEach(() => {
    state.canView = true;
    state.canViewFor = true;
    state.permissionsLoading = false;
    state.directoryLoading = false;
    state.people = new Map([['u1', { employeeId: 'e1' }]]);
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
    renderAt('/colaborador/pessoas/u-eu');
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
  });

  it('uma pessoa fora do diretório fica no perfil de colega', () => {
    renderAt('/colaborador/pessoas/desconhecido');
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
  });

  it('enquanto carrega não decide nada', () => {
    state.directoryLoading = true;
    renderAt('/colaborador/pessoas/u1');
    expect(screen.queryByText('perfil de colega')).not.toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/u1');
  });
});
