import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Admissão (PRIMAVERA) e Contrato (docs/primavera-campos-admissao.md). Base simulada.
const h = vi.hoisted(() => ({
  employee: {} as Record<string, unknown>,
  contract: null as null | Record<string, unknown>,
  canEdit: true,
  error: null as null | { code: string; message: string },
  calls: [] as { table: string; op: string; payload?: unknown; opts?: unknown }[],
  toast: vi.fn(),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({ canExecuteTopicFor: () => h.canEdit }),
}));
// Select da Radix → <select> nativo, com o id do trigger para a etiqueta.
vi.mock('@/components/ui/select', async () => {
  const React = await import('react');
  type El = React.ReactElement<{ id?: string; children?: React.ReactNode }>;
  const findId = (children: React.ReactNode): string | undefined => {
    for (const child of React.Children.toArray(children) as El[]) {
      if (child?.props?.id) return child.props.id;
    }
    return undefined;
  };
  return {
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value: string;
      onValueChange: (v: string) => void;
      children: React.ReactNode;
    }) => (
      <select id={findId(children)} value={value} onChange={e => onValueChange(e.target.value)}>
        {children}
      </select>
    ),
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
      <option value={value}>{children}</option>
    ),
  };
});
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({
          data: table === 'employees' ? h.employee : h.contract,
          error: null,
        }),
        update: async (payload: unknown) => {
          h.calls.push({ table, op: 'update', payload });
          return { error: h.error };
        },
        upsert: async (payload: unknown, opts: unknown) => {
          h.calls.push({ table, op: 'upsert', payload, opts });
          return { error: h.error };
        },
        delete: () => {
          h.calls.push({ table, op: 'delete' });
          return q;
        },
      };
      // update().eq(): devolve a promessa do update
      const origUpdate = q.update;
      (q as Record<string, unknown>).update = (payload: unknown) => ({
        eq: () => origUpdate(payload),
      });
      return q;
    },
  },
}));

import { EmployeeAdmissionFields, useEmployeeAdmission } from '../EmployeeAdmissionFields';
import { EmployeeContractCard } from '../EmployeeContractCard';

const wrap = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>
  );

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  vi.clearAllMocks();
  h.calls = [];
  h.error = null;
  h.canEdit = true;
  h.contract = null;
  h.employee = {
    sexo: 'F',
    estado_civil: 'casado',
    dependentes: 2,
    titular_unico: false,
    incapacidade_pct: '0.00',
    naturalidade: 'Lisboa',
    cc_validade: '2030-01-01',
    passaporte_numero: null,
    passaporte_validade: null,
    carta_conducao_numero: null,
    carta_conducao_categorias: null,
    carta_conducao_validade: null,
    habilitacoes: null,
  };
});

/**
 * Como na ficha (EmployeeGeneralTab): os campos de admissão estão nos grupos Identificação,
 * Documentos e IRS, dentro do formulário, e gravam com o «Guardar alterações» (admission.save()).
 */
const Ficha = ({ onSaved = vi.fn() }: { onSaved?: () => void }) => {
  const admission = useEmployeeAdmission('e1');
  return (
    <form
      onSubmit={async event => {
        event.preventDefault();
        if (Object.keys(admission.errors).length) return;
        if (await admission.save()) onSaved();
      }}
    >
      <span data-testid="dirty">{admission.dirty ? 'sim' : 'não'}</span>
      <EmployeeAdmissionFields admission={admission} part="identity" employeeId="e1" />
      <EmployeeAdmissionFields admission={admission} part="documents" employeeId="e1" />
      <EmployeeAdmissionFields admission={admission} part="irs" employeeId="e1" />
      <button type="submit">Guardar alterações</button>
    </form>
  );
};

describe('Admissão (PRIMAVERA) na ficha', () => {
  it('mostra o que está gravado, com rótulos, repartido pelos grupos', async () => {
    wrap(<Ficha />);
    expect(await screen.findByLabelText('Naturalidade')).toHaveValue('Lisboa');
    expect(screen.getByLabelText('Sexo')).toHaveValue('F');
    expect(screen.getByLabelText('Estado civil')).toHaveValue('casado');
    expect(screen.getByRole('option', { name: 'União de facto' })).toBeInTheDocument();
    expect(screen.getByLabelText('N.º de dependentes (IRS)')).toHaveValue('2');
    expect(screen.getByLabelText('Validade do Cartão de Cidadão')).toHaveValue('2030-01-01');
    expect(screen.getByLabelText('Habilitações literárias')).toBeInTheDocument();
    expect(screen.getByLabelText('N.º do passaporte')).toBeInTheDocument();
    expect(screen.getByLabelText('Categorias da carta')).toBeInTheDocument();
    expect(screen.getByLabelText('Grau de incapacidade (%)')).toBeInTheDocument();
    expect(screen.getByLabelText('Único titular de rendimentos (IRS)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guardar admissão/ })).toBeNull();
  });

  it('as alterações contam como «por guardar» e gravam com o Guardar da ficha', async () => {
    const onSaved = vi.fn();
    wrap(<Ficha onSaved={onSaved} />);
    await screen.findByLabelText('Naturalidade');
    expect(screen.getByTestId('dirty')).toHaveTextContent('não');
    await userEvent.type(screen.getByLabelText('N.º do passaporte'), ' PA123 ');
    await userEvent.click(screen.getByLabelText('Único titular de rendimentos (IRS)'));
    expect(screen.getByTestId('dirty')).toHaveTextContent('sim');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar alterações' }));
    await waitFor(() => expect(h.calls).toHaveLength(1));
    expect(h.calls[0]).toMatchObject({ table: 'employees', op: 'update' });
    expect(h.calls[0].payload).toMatchObject({
      passaporte_numero: 'PA123',
      titular_unico: true,
      dependentes: 2,
      naturalidade: 'Lisboa',
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it('sem alterações, o Guardar não grava a admissão', async () => {
    wrap(<Ficha />);
    await screen.findByLabelText('Naturalidade');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar alterações' }));
    expect(h.calls).toHaveLength(0);
  });

  it('valida dependentes 0 a 20 e incapacidade 0 a 100 (aceita vírgula); com erro não grava', async () => {
    wrap(<Ficha />);
    const dep = await screen.findByLabelText('N.º de dependentes (IRS)');
    await userEvent.clear(dep);
    await userEvent.type(dep, '25');
    expect(screen.getByText('Entre 0 e 20.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar alterações' }));
    expect(h.calls).toHaveLength(0);
    await userEvent.clear(dep);
    await userEvent.type(dep, 'a3');
    expect(dep).toHaveValue('3');
    const inc = screen.getByLabelText('Grau de incapacidade (%)');
    await userEvent.clear(inc);
    await userEvent.type(inc, '120');
    expect(screen.getByText('Entre 0 e 100.')).toBeInTheDocument();
    await userEvent.clear(inc);
    await userEvent.type(inc, '62,5');
    expect(screen.queryByText('Entre 0 e 100.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar alterações' }));
    await waitFor(() =>
      expect(h.calls[0]?.payload).toMatchObject({ dependentes: 3, incapacidade_pct: 62.5 })
    );
  });

  it.each([
    ['23514', 'Há um valor que não é aceite. Reveja os campos.'],
    ['42501', 'Sem permissão para alterar esta ficha.'],
  ])('erro %s traduzido, e a ficha não dá por guardada', async (code, text) => {
    h.error = { code, message: 'x' };
    const onSaved = vi.fn();
    wrap(<Ficha onSaved={onSaved} />);
    await userEvent.type(await screen.findByLabelText('Habilitações literárias'), '12.º ano');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar alterações' }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ description: text }))
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('sem permissão de editar: campos só de leitura', async () => {
    h.canEdit = false;
    wrap(<Ficha />);
    expect(await screen.findByLabelText('Naturalidade')).toBeDisabled();
    expect(screen.getByLabelText('N.º de dependentes (IRS)')).toBeDisabled();
  });

  it('Enter num campo da admissão grava a ficha com a admissão', async () => {
    wrap(<Ficha />);
    const nat = await screen.findByLabelText('Naturalidade');
    await userEvent.clear(nat);
    await userEvent.type(nat, 'Porto{Enter}');
    await waitFor(() =>
      expect(h.calls).toContainEqual(
        expect.objectContaining({
          table: 'employees',
          op: 'update',
          payload: expect.objectContaining({ naturalidade: 'Porto' }),
        })
      )
    );
  });
});

describe('Contrato (separador Financeiro)', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['1234,56', 1234.56],
    ['1234.56', 1234.56],
  ])('vencimento «%s» grava %s', async (typed, value) => {
    wrap(<EmployeeContractCard employeeId="e1" />);
    await userEvent.type(await screen.findByLabelText('Vencimento base mensal (€, bruto)'), typed);
    await userEvent.click(screen.getByRole('button', { name: /Guardar contrato/ }));
    await waitFor(() => expect(h.calls[0]?.payload).toMatchObject({ vencimento_base: value }));
  });

  it('sem linha aparece vazio; grava com upsert por employee_id', async () => {
    wrap(<EmployeeContractCard employeeId="e1" />);
    const cat = await screen.findByLabelText('Categoria profissional');
    expect(cat).toHaveValue('');
    expect(screen.getByLabelText('Modalidade do contrato')).toHaveValue('__none__');
    await userEvent.type(cat, 'Gestor TVDE');
    await userEvent.selectOptions(screen.getByLabelText('Modalidade do contrato'), 'sem_termo');
    await userEvent.type(screen.getByLabelText('Vencimento base mensal (€, bruto)'), '1250,50');
    await userEvent.click(screen.getByRole('button', { name: /Guardar contrato/ }));
    await waitFor(() => expect(h.calls).toHaveLength(1));
    expect(h.calls[0]).toMatchObject({
      table: 'employee_contracts',
      op: 'upsert',
      payload: {
        employee_id: 'e1',
        categoria_profissional: 'Gestor TVDE',
        modalidade_contrato: 'sem_termo',
        vencimento_base: 1250.5,
        contrato_fim: null,
      },
      opts: { onConflict: 'employee_id' },
    });
    expect(screen.getAllByRole('option')).toHaveLength(6);
  });

  it('termo certo exige o fim; vencimento negativo recusado', async () => {
    h.contract = {
      categoria_profissional: 'X',
      modalidade_contrato: 'sem_termo',
      vencimento_base: 1000,
      contrato_fim: null,
    };
    wrap(<EmployeeContractCard employeeId="e1" />);
    await userEvent.selectOptions(
      await screen.findByLabelText('Modalidade do contrato'),
      'termo_certo'
    );
    expect(screen.getByText('Obrigatória num contrato a termo certo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Guardar contrato/ })).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Fim do contrato/), '2027-06-30');
    expect(screen.queryByText(/Obrigatória/)).toBeNull();
    const venc = screen.getByLabelText('Vencimento base mensal (€, bruto)');
    await userEvent.clear(venc);
    await userEvent.type(venc, '-5');
    expect(screen.getByText('Indique um valor igual ou maior que 0.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Guardar contrato/ })).toBeDisabled();
  });

  it.each([
    ['42501', 'Só o RH, o admin da empresa ou um super admin podem alterar o contrato.'],
    ['23514', 'Há um valor que não é aceite. Reveja os campos.'],
  ])('erro %s traduzido', async (code, text) => {
    h.error = { code, message: 'x' };
    wrap(<EmployeeContractCard employeeId="e1" />);
    await userEvent.type(await screen.findByLabelText('Categoria profissional'), 'A');
    await userEvent.click(screen.getByRole('button', { name: /Guardar contrato/ }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ description: text }))
    );
  });
});
