import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { workspaceEmployeeRoutes } from '../../hooks/useEmployeeRoutes';
import EmployeesPage from '../EmployeesPage';

const ANA = {
  id: 'e1',
  name: 'Ana Silva',
  email: 'ana@exemplo.pt',
  company_id: 'c1',
  is_active: true,
  companies: { id: 'c1', name: 'Acme Lda' },
};
const RUI = { ...ANA, id: 'e2', name: 'Rui Costa', is_active: false };

// Os ecrãs filhos pesados não interessam: guarda-se o que a página lhes passa.
const table = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ role: 'admin' }) }));
vi.mock('../../components/employees/EmployeesTable', () => ({
  EmployeesTable: (props: Record<string, unknown>) => {
    table.props = props;
    return <div data-testid="tabela" />;
  },
}));
const stats = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('../../components/employees/EmployeesStats', () => ({
  EmployeesStats: (props: Record<string, unknown>) => {
    stats.props = props;
    return null;
  },
}));
vi.mock('../../components/employees/EmployeesToolbar', () => ({ EmployeesToolbar: () => null }));
vi.mock('../../components/employees/MissingBirthdatesNotice', () => ({
  MissingBirthdatesNotice: () => null,
}));
const dialog = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('../../components/employees/PendingDocumentsDialog', () => ({
  PendingDocumentsDialog: (props: Record<string, unknown>) => {
    dialog.props = props;
    return null;
  },
}));
vi.mock('../../components/employees/MoveEmployeesDialog', () => ({
  MoveEmployeesDialog: () => null,
}));
vi.mock('@/components/admin/EmployeeAvisoDialog', () => ({ default: () => null }));
vi.mock('@/components/admin/DeleteConfirmDialog', () => ({ default: () => null }));
vi.mock('@/components/admin/ChangeEmployeePasswordDialog', () => ({ default: () => null }));
vi.mock('@/components/admin/ResendInviteSuccessDialog', () => ({ default: () => null }));
vi.mock('@/components/admin/CompanyScopeNotice', () => ({ CompanyScopeNotice: () => null }));

let canEdit = true;
let canOfferMove = true;
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    canExecuteTopic: () => canEdit,
    canExecuteTopicFor: () => canEdit,
    scopeOf: () => 'all',
    teamEmployeeIds: new Set<string>(),
    isLoading: false,
  }),
}));
const scope = vi.hoisted(() => ({
  value: { ids: null as Set<string> | null, singleCompanyId: null as string | null },
}));
vi.mock('../../context/CompanyScopeContext', () => ({ useCompanyScope: () => scope.value }));
vi.mock('../../hooks/useCompanyMembership', () => ({
  useMoveAccess: () => ({ canOfferMove: () => canOfferMove }),
}));
// Documentos por aprovar de duas empresas: a do ANA (c1) e outra (c2).
const DOC_C1 = {
  id: 'd1',
  employee_id: 'e1',
  employee: { id: 'e1', name: 'Ana', company_id: 'c1' },
};
const DOC_C2 = {
  id: 'd2',
  employee_id: 'e9',
  employee: { id: 'e9', name: 'Zé', company_id: 'c2' },
};
vi.mock('../../hooks/useDocumentAlerts', () => ({
  useDocumentAlerts: () => ({
    pending: [DOC_C1, DOC_C2],
    expiringOf: () => [],
    pendingOf: () => [],
    refetch: vi.fn(),
  }),
}));
vi.mock('../../hooks/useEmployeeAvatars', () => ({ useEmployeeAvatars: () => () => null }));
vi.mock('../../hooks/useEmployeeLastSignIn', () => ({
  useEmployeeLastSignIn: () => ({ accessOf: () => null }),
}));
vi.mock('../../hooks/useEmployeeListActions', () => ({
  useEmployeeListActions: () => ({
    employees: [ANA, RUI],
    isLoading: false,
    resendingId: null,
    noticesFor: null,
    passwordFor: null,
    deleteFor: null,
    invite: null,
    isDeleting: false,
    setNoticesFor: vi.fn(),
    setPasswordFor: vi.fn(),
    setDeleteFor: vi.fn(),
    setInvite: vi.fn(),
    confirmDelete: vi.fn(),
    resend: vi.fn(),
    toggle: vi.fn(),
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useCompanies', () => ({
  useCompanies: () => ({ companies: [{ id: 'c1', name: 'Acme Lda', is_active: true }] }),
}));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/admin/colaboradores']}>
      <EmployeesPage />
    </MemoryRouter>
  );

type CanMove = (employee: typeof ANA) => boolean;
const canMoveProp = () => table.props?.canMove as CanMove;

describe('EmployeesPage: lista de Colaboradores', () => {
  beforeEach(() => {
    table.props = null;
    stats.props = null;
    dialog.props = null;
    scope.value = { ids: null, singleCompanyId: null };
    canEdit = true;
    canOfferMove = true;
  });

  it('abre sem erro (a lista chama canMove a cada render)', () => {
    expect(() => renderPage()).not.toThrow();
    expect(table.props).not.toBeNull();
  });

  it('quem pode editar e administra a empresa pode mover colaboradores ativos', () => {
    renderPage();
    expect(canMoveProp()(ANA)).toBe(true);
  });

  it('não se move um colaborador inativo', () => {
    renderPage();
    expect(canMoveProp()(RUI)).toBe(false);
  });

  it('sem permissão de editar não se move ninguém', () => {
    canEdit = false;
    renderPage();
    expect(canMoveProp()(ANA)).toBe(false);
  });

  it('sem administrar a empresa atual da ficha não se move', () => {
    canOfferMove = false;
    renderPage();
    expect(canMoveProp()(ANA)).toBe(false);
  });

  describe('cartões do topo seguem o seletor de empresa', () => {
    it('"Todas as empresas": os documentos por aprovar são todos', () => {
      renderPage();
      expect(stats.props?.pendingDocuments).toBe(2);
    });

    it('com uma empresa escolhida, só contam os documentos dela', () => {
      scope.value = { ids: new Set(['c1']), singleCompanyId: 'c1' };
      renderPage();
      expect(stats.props?.pendingDocuments).toBe(1);
      expect((dialog.props?.pending as { id: string }[]).map(d => d.id)).toEqual(['d1']);
    });

    it('com um grupo sem documentos por aprovar o cartão fica a zero', () => {
      scope.value = { ids: new Set(['c3']), singleCompanyId: null };
      renderPage();
      expect(stats.props?.pendingDocuments).toBe(0);
    });
  });
});

describe('EmployeesPage: dentro do Diretório (vista Tabela)', () => {
  beforeEach(() => {
    table.props = null;
    scope.value = { ids: null, singleCompanyId: null };
    canEdit = true;
  });

  const Where = () => {
    const location = useLocation();
    return (
      <div data-testid="onde" data-from={(location.state as { from?: string } | null)?.from ?? ''}>
        {location.pathname}
      </div>
    );
  };
  const renderEmbedded = () =>
    render(
      <MemoryRouter initialEntries={['/colaborador/pessoas?vista=tabela']}>
        <Routes>
          <Route
            path="/colaborador/pessoas"
            element={<EmployeesPage embedded routes={workspaceEmployeeRoutes} />}
          />
          <Route path="*" element={<div>destino</div>} />
        </Routes>
        <Where />
      </MemoryRouter>
    );

  it('sem o cabeçalho próprio (o Diretório já tem o título e «Novo colaborador»)', () => {
    renderEmbedded();
    expect(screen.queryByRole('heading', { name: 'Colaboradores' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Novo colaborador/ })).not.toBeInTheDocument();
  });

  it('abrir uma ficha leva à ficha dentro de Colaboradores', () => {
    renderEmbedded();
    act(() => (table.props?.onOpen as (employee: typeof ANA) => void)(ANA));
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/ficha/e1');
    // Guarda de onde veio, para o «voltar» regressar à tabela com os filtros
    expect(screen.getByTestId('onde')).toHaveAttribute(
      'data-from',
      '/colaborador/pessoas?vista=tabela'
    );
  });

  it('na área de administração continua igual: cabeçalho e ficha em /admin', () => {
    render(
      <MemoryRouter initialEntries={['/admin/colaboradores']}>
        <Routes>
          <Route path="/admin/colaboradores" element={<EmployeesPage />} />
          <Route path="*" element={<div>destino</div>} />
        </Routes>
        <Where />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'Colaboradores' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Novo colaborador/ })).toBeInTheDocument();
    act(() => (table.props?.onOpen as (employee: typeof ANA) => void)(ANA));
    expect(screen.getByTestId('onde')).toHaveTextContent('/admin/colaboradores/e1');
    expect(screen.getByTestId('onde')).toHaveAttribute('data-from', '');
  });
});
