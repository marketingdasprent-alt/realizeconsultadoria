import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeeRecordView } from '../EmployeeRecordView';

const ANA = {
  id: 'e1',
  name: 'Ana Silva',
  email: 'ana@exemplo.pt',
  company_id: 'c1',
  is_active: true,
  companies: { name: 'Acme Lda' },
};

const db = vi.hoisted(() => ({
  employee: null as unknown,
  error: null as unknown,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () => Promise.resolve({ data: [], error: null }),
        maybeSingle: () =>
          table === 'employees'
            ? Promise.resolve({ data: db.employee, error: db.error })
            : Promise.resolve({ data: null, error: null }),
      };
      return chain;
    },
  },
}));

// A mesma função em todos os renders (a ficha volta a ler os dados se ela mudar).
const toastFn = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: toastFn }) }));

const perms = vi.hoisted(() => ({
  canEdit: true,
  canVacation: true,
  outOfScope: false,
  isLoading: false,
  askedFor: [] as string[],
}));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    isLoading: perms.isLoading,
    canExecuteTopicFor: (_module: string, topic: string, employeeId: string) => {
      perms.askedFor.push(employeeId);
      return topic === 'vacation' ? perms.canVacation : perms.canEdit;
    },
    canViewTopicFor: () => !perms.outOfScope,
    scopeOf: () => (perms.outOfScope ? 'team' : 'all'),
    teamEmployeeIds: new Set<string>(),
    ownEmployeeIds: [],
  }),
}));
vi.mock('@/modules/documents/hooks/useEmployeeDocuments', () => ({
  useEmployeeDocuments: () => ({ all: [], refetch: vi.fn() }),
}));
vi.mock('../../../hooks/useEmployeeAvatars', () => ({ useEmployeeAvatars: () => () => null }));
vi.mock('../../../hooks/useSalaryBlocked', () => ({
  useSalaryBlocked: () => ({ blocked: false, isLoading: false }),
}));

// Os separadores pesados não interessam: cada um mostra só o seu nome.
vi.mock('../EmployeeVacationTab', () => ({
  default: () => <div data-testid="painel-ferias" />,
}));
vi.mock('../EmployeeDocumentsTab', () => ({
  default: () => <div data-testid="painel-documentos" />,
}));
vi.mock('../EmployeeAttachmentsTab', () => ({
  default: () => <div data-testid="painel-anexos" />,
}));
vi.mock('../EmployeeEmailsTab', () => ({
  default: () => <div data-testid="painel-emails" />,
}));
vi.mock('../EmployeeFoldersTab', () => ({
  default: () => <div data-testid="painel-pastas" />,
}));
vi.mock('../EmployeePayslipsTab', () => ({
  default: () => <div data-testid="painel-recibos" />,
}));
vi.mock('../EmployeeFinanceHistoryTab', () => ({
  default: () => <div data-testid="painel-financeiro" />,
}));
vi.mock('../EmployeeAdminAccountCard', () => ({ EmployeeAdminAccountCard: () => null }));
vi.mock('../EmployeeDocumentAlerts', () => ({ EmployeeDocumentAlerts: () => null }));

const general = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('../EmployeeGeneralTab', () => ({
  default: (props: Record<string, unknown>) => {
    general.props = props;
    return <div data-testid="painel-perfil" />;
  },
}));
vi.mock('../EmployeeProfileHeader', () => ({
  EmployeeProfileHeader: ({
    employee,
    onBack,
  }: {
    employee: { name: string };
    onBack: () => void;
  }) => (
    <button type="button" onClick={onBack}>
      Cabeçalho de {employee.name}
    </button>
  ),
}));

const renderView = (props: Partial<Parameters<typeof EmployeeRecordView>[0]> = {}) => {
  const onBack = vi.fn();
  const onCreated = vi.fn();
  render(<EmployeeRecordView employeeId="e1" onBack={onBack} onCreated={onCreated} {...props} />);
  return { onBack, onCreated };
};

const tabNames = () => screen.getAllByRole('tab').map(tab => tab.textContent);

describe('EmployeeRecordView', () => {
  beforeEach(() => {
    db.employee = ANA;
    db.error = null;
    perms.canEdit = true;
    perms.canVacation = true;
    perms.outOfScope = false;
    perms.isLoading = false;
    perms.askedFor = [];
    general.props = null;
  });

  it('mostra todos os separadores a quem pode editar', async () => {
    renderView();
    await screen.findByText('Cabeçalho de Ana Silva');
    expect(tabNames()).toEqual([
      'Perfil',
      'Férias',
      'Documentos',
      'Recibos',
      'Financeiro',
      'Anexos',
      'Emails',
      'Pastas',
    ]);
  });

  it('só mostra Perfil e Férias a quem só pode gerir férias', async () => {
    perms.canEdit = false;
    renderView();
    await screen.findByText('Cabeçalho de Ana Silva');
    expect(tabNames()).toEqual(['Perfil', 'Férias']);
  });

  it('só mostra Perfil sem permissões de edição nem de férias', async () => {
    perms.canEdit = false;
    perms.canVacation = false;
    renderView();
    await screen.findByText('Cabeçalho de Ana Silva');
    expect(tabNames()).toEqual(['Perfil']);
  });

  it('abre o separador pedido em tab', async () => {
    renderView({ tab: 'documentos' });
    expect(await screen.findByTestId('painel-documentos')).toBeInTheDocument();
  });

  it('um tab inválido abre o Perfil', async () => {
    renderView({ tab: 'inexistente' });
    expect(await screen.findByTestId('painel-perfil')).toBeInTheDocument();
  });

  it('um tab sem permissão abre o Perfil', async () => {
    perms.canVacation = false;
    perms.canEdit = false;
    renderView({ tab: 'documentos' });
    expect(await screen.findByTestId('painel-perfil')).toBeInTheDocument();
    expect(screen.queryByTestId('painel-documentos')).not.toBeInTheDocument();
  });

  it('avisa quem usa a ficha ao mudar de separador', async () => {
    const onTabChange = vi.fn();
    renderView({ tab: null, onTabChange });
    await screen.findByText('Cabeçalho de Ana Silva');
    await userEvent.click(screen.getByRole('tab', { name: 'Férias' }));
    expect(onTabChange).toHaveBeenCalledWith('ferias');
  });

  it('sem tab, guarda o separador no próprio estado', async () => {
    renderView();
    await screen.findByText('Cabeçalho de Ana Silva');
    await userEvent.click(screen.getByRole('tab', { name: 'Anexos' }));
    expect(await screen.findByTestId('painel-anexos')).toBeInTheDocument();
  });

  it('o botão voltar do cabeçalho chama onBack', async () => {
    const { onBack } = renderView();
    await userEvent.click(await screen.findByText('Cabeçalho de Ana Silva'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('ficha inexistente: diz que não existe e não mostra «Novo colaborador»', async () => {
    db.employee = null;
    const { onBack } = renderView({ employeeId: 'nao-existe' });
    expect(
      await screen.findByText('Este colaborador não existe ou não tem acesso')
    ).toBeInTheDocument();
    expect(screen.queryByText('Novo colaborador')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Voltar aos colaboradores' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('/ficha/novo (id que não é um id): diz que não existe, não «não foi possível abrir»', async () => {
    renderView({ employeeId: 'novo' });
    expect(
      await screen.findByText('Este colaborador não existe ou não tem acesso')
    ).toBeInTheDocument();
    expect(screen.queryByText('Não foi possível abrir a ficha')).toBeNull();
  });

  it('falha ao ler a ficha: não diz que não existe e deixa tentar outra vez', async () => {
    db.employee = null;
    db.error = { message: 'Failed to fetch' };
    renderView();
    expect(await screen.findByText('Não foi possível abrir a ficha')).toBeInTheDocument();
    expect(screen.queryByText('Este colaborador não existe ou não tem acesso')).toBeNull();
    db.employee = ANA;
    db.error = null;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
    expect(await screen.findByText('Cabeçalho de Ana Silva')).toBeInTheDocument();
  });

  it('pede as permissões pelo id da ficha (alcance de equipa)', async () => {
    renderView({ employeeId: 'e1' });
    await screen.findByText('Cabeçalho de Ana Silva');
    expect(perms.askedFor.length).toBeGreaterThan(0);
    expect(new Set(perms.askedFor)).toEqual(new Set(['e1']));
  });

  it('enquanto as permissões carregam mostra o carregamento', () => {
    perms.isLoading = true;
    renderView();
    expect(screen.queryByText('Cabeçalho de Ana Silva')).toBeNull();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });

  it('ficha fora da equipa: mostra o aviso de equipa', async () => {
    perms.outOfScope = true;
    renderView();
    expect(await screen.findByText('Esta ficha não é da sua equipa')).toBeInTheDocument();
  });

  it('sem id é a criação: sem separadores e com a empresa já escolhida', async () => {
    renderView({ employeeId: undefined, defaultCompanyId: 'c9' });
    expect(await screen.findByText('Novo colaborador')).toBeInTheDocument();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    await waitFor(() => expect(general.props).not.toBeNull());
    expect(general.props).toMatchObject({ isEditMode: false, defaultCompanyId: 'c9' });
  });

  it('passa onBack ao separador Perfil e avisa onCreated e onChanged ao criar', async () => {
    const onChanged = vi.fn();
    const { onBack, onCreated } = renderView({ onChanged });
    await screen.findByTestId('painel-perfil');
    expect(general.props?.onBack).toBe(onBack);
    (general.props?.onCreated as (id: string) => void)('novo-id');
    expect(onCreated).toHaveBeenCalledWith('novo-id');
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  describe('com separadores à frente e cabeçalho próprio', () => {
    const leadingTabs = [
      { value: 'sobre', label: 'Sobre', render: () => <div data-testid="painel-sobre" /> },
    ];
    const renderHeader = ({
      employee,
      onChanged,
    }: {
      employee: { name: string };
      onChanged: () => void;
    }) => (
      <button type="button" onClick={onChanged}>
        Cabeçalho próprio de {employee.name}
      </button>
    );

    it('põe Sobre à frente, chama Ficha ao formulário e abre Sobre por omissão', async () => {
      renderView({ leadingTabs, profileLabel: 'Ficha', renderHeader });
      expect(await screen.findByTestId('painel-sobre')).toBeInTheDocument();
      expect(tabNames().slice(0, 3)).toEqual(['Sobre', 'Ficha', 'Férias']);
      expect(screen.queryByText('Cabeçalho de Ana Silva')).toBeNull();
      expect(screen.getByText('Cabeçalho próprio de Ana Silva')).toBeInTheDocument();
    });

    it('?tab=perfil abre a Ficha e um tab desconhecido abre Sobre', async () => {
      const first = render(
        <EmployeeRecordView
          employeeId="e1"
          onBack={vi.fn()}
          onCreated={vi.fn()}
          tab="perfil"
          leadingTabs={leadingTabs}
        />
      );
      expect(await screen.findByTestId('painel-perfil')).toBeInTheDocument();
      first.unmount();
      renderView({ tab: 'xyz', leadingTabs });
      expect(await screen.findByTestId('painel-sobre')).toBeInTheDocument();
    });

    it('o cabeçalho próprio avisa onChanged', async () => {
      const onChanged = vi.fn();
      renderView({ leadingTabs, renderHeader, onChanged });
      await userEvent.click(await screen.findByText('Cabeçalho próprio de Ana Silva'));
      expect(onChanged).toHaveBeenCalledTimes(1);
    });

    it('na criação não há separadores à frente', async () => {
      renderView({ employeeId: undefined, leadingTabs });
      expect(await screen.findByText('Novo colaborador')).toBeInTheDocument();
      expect(screen.queryByTestId('painel-sobre')).toBeNull();
      expect(screen.queryAllByRole('tab')).toHaveLength(0);
    });
  });
});
