import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeesAdminGate } from '../EmployeesAdminGate';

type Permissions = {
  isLoading: boolean;
  canView: (module: string) => boolean;
  canExecuteTopic: (module: string, topic: string) => boolean;
};
const state = vi.hoisted(() => ({
  access: { isAdmin: true, isLoading: false },
  permissions: {
    isLoading: false,
    canView: () => true,
    canExecuteTopic: () => true,
  } as Permissions,
}));
vi.mock('@/modules/workspace/hooks/useIsAdmin', () => ({
  useAdminAccess: () => state.access,
}));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => state.permissions,
}));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/colaborador/pessoas" element={<div>diretório</div>} />
        <Route path="/colaborador/pessoas/:userId" element={<div>perfil de colega</div>} />
        <Route element={<EmployeesAdminGate />}>
          <Route path="/colaborador/pessoas/ficha/:employeeId" element={<div>ficha</div>} />
        </Route>
        <Route element={<EmployeesAdminGate requireCreate />}>
          <Route path="/colaborador/pessoas/novo" element={<div>novo</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );

describe('EmployeesAdminGate', () => {
  beforeEach(() => {
    state.access = { isAdmin: true, isLoading: false };
    state.permissions = {
      isLoading: false,
      canView: () => true,
      canExecuteTopic: () => true,
    };
  });

  it('deixa passar o administrador com acesso a Colaboradores', () => {
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.getByText('ficha')).toBeInTheDocument();
  });

  it('o colaborador normal volta ao Diretório', () => {
    state.access = { isAdmin: false, isLoading: false };
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.getByText('diretório')).toBeInTheDocument();
    expect(screen.queryByText('ficha')).toBeNull();
  });

  it('o administrador sem o módulo Colaboradores volta ao Diretório', () => {
    state.permissions.canView = module => module !== 'employees';
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.getByText('diretório')).toBeInTheDocument();
  });

  it('a criação pede também a funcionalidade «Criar»', () => {
    state.permissions.canExecuteTopic = (_module, topic) => topic !== 'create';
    renderAt('/colaborador/pessoas/novo');
    expect(screen.getByText('diretório')).toBeInTheDocument();
    expect(screen.queryByText('novo')).toBeNull();
  });

  it('quem pode criar abre «Novo colaborador»', () => {
    renderAt('/colaborador/pessoas/novo');
    expect(screen.getByText('novo')).toBeInTheDocument();
  });

  it('ver a ficha não exige poder criar', () => {
    state.permissions.canExecuteTopic = () => false;
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.getByText('ficha')).toBeInTheDocument();
  });

  it('enquanto carrega não mostra a ficha nem redireciona', () => {
    state.access = { isAdmin: false, isLoading: true };
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.queryByText('ficha')).toBeNull();
    expect(screen.queryByText('diretório')).toBeNull();
  });

  it('enquanto as permissões carregam, o administrador espera', () => {
    state.permissions.isLoading = true;
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.queryByText('ficha')).toBeNull();
    expect(screen.queryByText('diretório')).toBeNull();
  });

  it('os segmentos fixos ganham à rota :userId (o perfil de colega fica como está)', () => {
    renderAt('/colaborador/pessoas/novo');
    expect(screen.queryByText('perfil de colega')).toBeNull();
  });

  it('um :userId normal continua a abrir o perfil de colega', () => {
    renderAt('/colaborador/pessoas/u-123');
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
  });
});
