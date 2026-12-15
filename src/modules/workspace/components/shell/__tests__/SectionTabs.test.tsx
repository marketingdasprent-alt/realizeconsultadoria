import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionTabs } from '../SectionTabs';

const state = vi.hoisted(() => ({
  isAdmin: true,
  modules: new Set<string>(['employees', 'calendar']),
}));
vi.mock('../../../hooks/useIsAdmin', () => ({
  useAdminAccess: () => ({ isAdmin: state.isAdmin, isLoading: false }),
}));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    canView: (module: string) => state.modules.has(module),
    isSuperAdmin: false,
    isLoading: false,
  }),
}));

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <SectionTabs />
    </MemoryRouter>
  );

describe('SectionTabs (barra de separadores das secções)', () => {
  beforeEach(() => {
    state.isAdmin = true;
    state.modules = new Set(['employees', 'calendar']);
  });

  it('Colaboradores já não tem a aba «Fichas e documentos»: sem barra, nem para o admin com o módulo', () => {
    renderAt('/colaborador/pessoas');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByText('Fichas e documentos')).not.toBeInTheDocument();
  });

  it('a ficha dentro de Colaboradores também não mostra a barra', () => {
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('as outras secções mantêm os separadores do admin', () => {
    renderAt('/colaborador/pedidos');
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByText('Gestão da equipa')).toBeInTheDocument();
  });

  it('Tickets: com o módulo Suporte não há separador «Os meus tickets» (a fila «Meus» já está lá)', () => {
    state.modules = new Set(['support']);
    renderAt('/admin/suporte');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByText('Os meus tickets')).not.toBeInTheDocument();
    renderAt('/colaborador/tickets');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('o colaborador normal não vê barra nenhuma', () => {
    state.isAdmin = false;
    state.modules = new Set();
    renderAt('/colaborador/pessoas');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    renderAt('/colaborador/pedidos');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('o admin sem o módulo Colaboradores não vê nada novo', () => {
    state.modules = new Set(['calendar']);
    renderAt('/colaborador/pessoas');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });
});
