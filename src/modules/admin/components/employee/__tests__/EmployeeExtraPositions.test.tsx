import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Ficha → «Funções adicionais» (docs/funcoes-adicionais.md). Base simulada em memória.
const h = vi.hoisted(() => ({
  extras: [] as { employee_id: string; position_id: string }[],
  isSuperAdmin: true,
  loadFail: 0,
  writeError: null as null | { code: string; message: string },
  calls: [] as string[],
  toast: vi.fn(),
}));

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({ isSuperAdmin: h.isSuperAdmin }),
}));
vi.mock('../../../hooks/useCatalog', () => ({
  usePositions: () => ({
    isLoading: false,
    items: [
      { id: 'p-tvde', name: 'Diretor TVDE', departmentId: 'd-tvde' },
      { id: 'p-frota', name: 'Diretor de Frota', departmentId: 'd-frota' },
      { id: 'p-mec', name: 'Mecânico', departmentId: 'd-ofi' },
      { id: 'p-solta', name: 'Diretor Financeiro', departmentId: null },
    ],
  }),
  useCatalog: () => ({
    items: [
      { id: 'd-tvde', name: 'TVDE' },
      { id: 'd-frota', name: 'Frota' },
      { id: 'd-ofi', name: 'Oficina' },
    ],
  }),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({
    onValueChange,
    disabled,
    children,
  }: {
    onValueChange: (v: string) => void;
    disabled?: boolean;
    children: React.ReactNode;
  }) => (
    <select
      aria-label="Acrescentar função adicional"
      value=""
      disabled={disabled}
      onChange={e => onValueChange(e.target.value)}
    >
      <option value="">Acrescentar função</option>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const filters: Record<string, string> = {};
      let op: 'select' | 'delete' = 'select';
      const q = {
        select: () => q,
        delete: () => {
          op = 'delete';
          return q;
        },
        eq: (col: string, val: string) => {
          filters[col] = val;
          return q;
        },
        insert: async (row: { employee_id: string; position_id: string }) => {
          h.calls.push(`insert ${row.employee_id} ${row.position_id}`);
          if (h.writeError) return { error: h.writeError };
          h.extras.push(row);
          return { error: null };
        },
        then: (resolve: (v: unknown) => void) => {
          if (op === 'delete') {
            h.calls.push(`delete ${filters.employee_id} ${filters.position_id}`);
            if (h.writeError) return resolve({ error: h.writeError });
            h.extras = h.extras.filter(
              x => !(x.employee_id === filters.employee_id && x.position_id === filters.position_id)
            );
            return resolve({ error: null });
          }
          if (h.loadFail > 0) {
            h.loadFail -= 1;
            return resolve({ data: null, error: { message: 'rede' } });
          }
          return resolve({
            data: h.extras.filter(x => x.employee_id === filters.employee_id),
            error: null,
          });
        },
      };
      return q;
    },
  },
}));

import { EmployeeExtraPositions } from '../EmployeeExtraPositions';

const renderIt = (main = 'Diretor TVDE') =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EmployeeExtraPositions employeeId="e-ines" mainPosition={main} />
    </QueryClientProvider>
  );
const optionNames = () =>
  [
    ...(screen.getByRole('combobox', { name: 'Acrescentar função adicional' }) as HTMLSelectElement)
      .options,
  ]
    .slice(1)
    .map(o => o.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  h.extras = [];
  h.isSuperAdmin = true;
  h.loadFail = 0;
  h.writeError = null;
  h.calls = [];
});

describe('Funções adicionais na ficha', () => {
  it('sem adicionais: o texto e a lista para acrescentar sem a principal', async () => {
    renderIt();
    expect(await screen.findByText('Nenhuma. Só a função principal.')).toBeInTheDocument();
    expect(optionNames()).toEqual([
      'Diretor de Frota · Frota',
      'Mecânico · Oficina',
      'Diretor Financeiro · Sem departamento',
    ]);
  });

  it('acrescentar grava e passa a mostrar nome e departamento, e sai da lista', async () => {
    renderIt();
    await screen.findByText('Nenhuma. Só a função principal.');
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Acrescentar função adicional' }),
      'p-frota'
    );
    expect(h.calls).toEqual(['insert e-ines p-frota']);
    expect(await screen.findByText('Diretor de Frota')).toBeInTheDocument();
    expect(screen.getByText('· Frota')).toBeInTheDocument();
    await waitFor(() => expect(optionNames()).not.toContain('Diretor de Frota · Frota'));
  });

  it('tirar apaga a linha certa', async () => {
    h.extras = [{ employee_id: 'e-ines', position_id: 'p-frota' }];
    renderIt();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tirar a função Diretor de Frota' })
    );
    expect(h.calls).toEqual(['delete e-ines p-frota']);
    expect(await screen.findByText('Nenhuma. Só a função principal.')).toBeInTheDocument();
  });

  it('quem não é super admin só vê', async () => {
    h.isSuperAdmin = false;
    h.extras = [{ employee_id: 'e-ines', position_id: 'p-frota' }];
    renderIt();
    expect(await screen.findByText('Diretor de Frota')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tirar a função/ })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Acrescentar função adicional' })).toBeNull();
  });

  it.each([
    ['23505', 'Essa função já está na ficha.'],
    ['42501', 'Só um super admin pode mudar as funções adicionais.'],
  ])('erro %s ao acrescentar aparece traduzido', async (code, text) => {
    h.writeError = { code, message: 'x' };
    renderIt();
    await screen.findByText('Nenhuma. Só a função principal.');
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Acrescentar função adicional' }),
      'p-mec'
    );
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: text, variant: 'destructive' })
      )
    );
  });

  it('erro ao carregar mostra «Tentar outra vez», que recupera', async () => {
    h.loadFail = 1;
    renderIt();
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar outra vez' }));
    expect(await screen.findByText('Nenhuma. Só a função principal.')).toBeInTheDocument();
  });
});
