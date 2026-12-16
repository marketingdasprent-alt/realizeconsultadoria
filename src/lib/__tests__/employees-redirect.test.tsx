import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let role: string | null = 'employee';
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ role }) }));
vi.mock('@/modules/workspace/hooks/useIsAdmin', () => ({
  useAdminAccess: () => ({ isAdmin: true, isLoading: false }),
}));
vi.mock('@/components/admin/PrintPreviewHost', () => ({ PrintPreviewHost: () => null }));
vi.mock('@/components/ProtectedRoute', () => ({ ProtectedRoute: () => null }));
vi.mock('@/modules/auth/components/MfaGate', () => ({ MfaGate: () => null }));
vi.mock('@/modules/timeclock/context/WorkdayProvider', () => ({ WorkdayProvider: () => null }));
vi.mock('@/modules/workspace/components/WorkspaceLayout', () => ({ default: () => null }));
vi.mock('@/modules/workspace/components/WorkspacePage', () => ({ WorkspacePage: () => null }));
vi.mock('@/modules/admin/context/CompanyScopeContext', () => ({
  CompanyScopeProvider: () => null,
}));
vi.mock('@/components/layout/AdminLayout', () => ({ default: () => null }));

const Where = () => {
  const location = useLocation();
  return <div data-testid="onde">{location.pathname + location.search + location.hash}</div>;
};

const renderAt = async (url: string) => {
  const { AdminEmployeesRoute } = await import('@/components/layout/AdminArea');
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/admin/colaboradores"
          element={<AdminEmployeesRoute page={<div>lista antiga</div>} />}
        />
        <Route
          path="/admin/colaboradores/novo"
          element={<AdminEmployeesRoute page={<div>criação antiga</div>} />}
        />
        <Route
          path="/admin/colaboradores/:id"
          element={<AdminEmployeesRoute page={<div>ficha antiga</div>} />}
        />
        <Route path="/colaborador/pessoas" element={<div>diretório</div>} />
        <Route path="/colaborador/pessoas/novo" element={<div>criação nova</div>} />
        <Route path="/colaborador/pessoas/ficha/:id" element={<div>ficha nova</div>} />
      </Routes>
      <Where />
    </MemoryRouter>
  );
};

beforeEach(() => {
  role = 'employee';
});

describe('/admin/colaboradores* no Workspace (conta de colaborador, também admin)', () => {
  it('a lista vai para a vista «Tabela» do Diretório, mantendo os filtros', async () => {
    await renderAt('/admin/colaboradores?status=all&empresa=c1');
    expect(screen.getByText('diretório')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent(
      '/colaborador/pessoas?status=all&empresa=c1&vista=tabela'
    );
  });

  it('a criação vai para a criação nova, mantendo a empresa', async () => {
    await renderAt('/admin/colaboradores/novo?empresa=c1');
    expect(screen.getByText('criação nova')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/novo?empresa=c1');
  });

  it('a ficha vai para a ficha nova, mantendo o separador', async () => {
    await renderAt('/admin/colaboradores/e1?tab=documentos');
    expect(screen.getByText('ficha nova')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent(
      '/colaborador/pessoas/ficha/e1?tab=documentos'
    );
  });
});

describe('/admin/colaboradores* no painel de administração (conta só de admin)', () => {
  beforeEach(() => {
    role = 'admin';
  });

  it('a lista fica como sempre, sem redirecionar', async () => {
    await renderAt('/admin/colaboradores?status=all');
    expect(screen.getByText('lista antiga')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/admin/colaboradores?status=all');
  });

  it('a criação antiga continua', async () => {
    await renderAt('/admin/colaboradores/novo');
    expect(screen.getByText('criação antiga')).toBeInTheDocument();
  });

  it('a ficha antiga continua', async () => {
    await renderAt('/admin/colaboradores/e1?tab=documentos');
    expect(screen.getByText('ficha antiga')).toBeInTheDocument();
    expect(screen.getByTestId('onde')).toHaveTextContent('/admin/colaboradores/e1?tab=documentos');
  });
});

describe('/admin/suporte', () => {
  const open = async (url: string) => {
    const { AdminSupportRoute } = await import('@/components/layout/AdminArea');
    return render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route
            path="/admin/suporte"
            element={<AdminSupportRoute page={<div>página do painel</div>} />}
          />
          <Route path="/colaborador/tickets" element={<TicketsAddress />} />
        </Routes>
      </MemoryRouter>
    );
  };
  const TicketsAddress = () => {
    const { pathname, search } = useLocation();
    return <div>{`${pathname}${search}`}</div>;
  };

  it('no Workspace leva aos Tickets com o mesmo ticket ou pesquisa', async () => {
    role = 'employee';
    await open('/admin/suporte?t=abc');
    expect(screen.getByText('/colaborador/tickets?t=abc')).toBeInTheDocument();
    await open('/admin/suporte?q=a%40b.pt');
    expect(screen.getByText('/colaborador/tickets?q=a%40b.pt')).toBeInTheDocument();
  });

  it('no painel de administração fica a página dele', async () => {
    role = 'admin';
    await open('/admin/suporte?t=abc');
    expect(screen.getByText('página do painel')).toBeInTheDocument();
  });
});
