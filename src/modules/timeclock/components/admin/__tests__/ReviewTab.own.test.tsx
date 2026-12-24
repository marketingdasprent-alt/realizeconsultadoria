import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimeClockEntryWithRelations } from '@/lib/timeclock';
import { ReviewEntriesCard } from '../ReviewEntriesCard';
import { ReviewTab } from '../ReviewTab';

// Os próprios registos: o administrador decide-os como os dos outros; a chefia (só com a
// permissão de editar o ponto) não, e vê o aviso.

const admin = vi.hoisted(() => ({ answer: Promise.resolve({ data: true, error: null }) }));
vi.mock('../../../services/timeClockService', () => ({
  timeClockService: {
    isAdminOfEmployee: vi.fn(() => admin.answer),
    review: vi.fn(),
  },
}));
vi.mock('../../../hooks/useCurrentEmployee', () => ({
  useCurrentEmployee: () => ({ employee: { id: 'eu', name: 'Eu' }, isLoading: false }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('../EntryChip', () => ({ EntryChip: () => null }));
vi.mock('../ApprovalEmailsCard', () => ({ ApprovalEmailsCard: () => null }));
vi.mock('../AttemptsTable', () => ({ AttemptsTable: () => null }));
vi.mock('../EntryDialogs', () => ({ EntryDialogs: () => null }));

const entry = (id: string, employeeId: string, name: string) =>
  ({
    id,
    employee_id: employeeId,
    employee: { name },
    flags: [],
    work_mode: 'office',
    distance_m: null,
    location: null,
    address: null,
    employee_note: null,
    created_at: '2026-12-15T09:29:00Z',
  }) as unknown as TimeClockEntryWithRelations;

const renderTab = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ReviewTab
        canEdit
        review={{
          pending: [entry('p-eu', 'eu', 'Eu'), entry('p-ana', 'ana', 'Ana')],
          flagged: [],
          attempts: [],
          isLoading: false,
          error: null,
          refetch: vi.fn(),
        }}
      />
    </QueryClientProvider>
  );

describe('Ponto → Revisão: os próprios registos', () => {
  beforeEach(() => {
    admin.answer = Promise.resolve({ data: true, error: null });
  });

  it('o administrador aprova o seu registo como o dos outros', async () => {
    renderTab();
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Aprovar/ })).toHaveLength(2));
    expect(screen.queryByText(/É o seu registo/)).not.toBeInTheDocument();
  });

  it('a chefia não decide o seu: só o de outra pessoa, com o aviso no seu', async () => {
    admin.answer = Promise.resolve({ data: false, error: null });
    renderTab();
    expect(
      await screen.findByText('É o seu registo: tem de ser decidido por um administrador.')
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Aprovar/ })).toHaveLength(1);
  });

  it('se a pergunta falhar, o seu fica bloqueado', async () => {
    admin.answer = Promise.resolve({ data: false, error: new Error('rede') } as never);
    renderTab();
    expect(await screen.findByText(/É o seu registo/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Aprovar/ })).toHaveLength(1);
  });

  it('o "Selecionar todos" só leva o seu quando pode decidi-lo', () => {
    const entries = [entry('p-eu', 'eu', 'Eu'), entry('p-ana', 'ana', 'Ana')];
    const props = {
      title: 'A aguardar aprovação',
      description: '',
      emptyMessage: '',
      approveLabel: 'Aprovar',
      entries,
      canEdit: true,
      onAction: vi.fn(),
      onChanged: vi.fn(),
    };
    const { rerender } = render(<ReviewEntriesCard {...props} ownEmployeeId="eu" />);
    expect(screen.getByRole('checkbox', { name: 'Selecionar registo de Eu' })).toBeDisabled();
    rerender(<ReviewEntriesCard {...props} ownEmployeeId={null} />);
    expect(screen.getByRole('checkbox', { name: 'Selecionar registo de Eu' })).toBeEnabled();
  });
});
