import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { safeZodResolver } from '@/lib/safeZodResolver';
import { z } from 'zod';
import { primaveraEmployeeFields } from '@/lib/schemas';
import { buildPrimaveraDetails, type PrimaveraDetails } from '../../../../lib/employeeDetails';
import { useEmployeePrimavera } from '../../../../hooks/useEmployeePrimavera';
import { EmployeePrimaveraSection } from '../EmployeePrimaveraSection';

// A caixa «Horas diferentes em cada dia da semana» (Radix) observa o tamanho; o jsdom não tem
// ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

// O seletor da Realize (Radix) passa a um <select> simples no jsdom.
vi.mock('@/modules/workspace/components/RzSelect', () => ({
  RzSelect: ({
    value,
    onChange,
    options,
    ariaLabel,
  }: {
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
    ariaLabel?: string;
  }) => (
    <select aria-label={ariaLabel} value={value} onChange={e => onChange(e.target.value)}>
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

vi.mock('../../../../hooks/usePrimaveraCompanies', () => ({
  usePrimaveraCompanies: () => ({
    companies: [
      { code: 'REALIZE', name: 'Realize Consultadoria, Lda' },
      { code: 'PROP', name: 'URBANGO, LDA' },
    ],
    isLoading: false,
    error: null,
  }),
}));

const COMPANIES = [
  { id: 'c-realize', name: 'Realize Consultadoria', primavera_company: 'REALIZE' },
  { id: 'c-urbango', name: 'Urbango', primavera_company: 'PROP' },
  { id: 'c-outra', name: 'Outra', primavera_company: null },
];

const EXISTING = {
  nif: '123456789',
  niss: '12345678901',
  address: 'Rua A, 1',
  postal_code: '1000-123',
  city: 'Lisboa',
  primavera_company: 'REALIZE',
  primavera_code: '034',
  contract_daily_hours: '8',
};

const EMPTY = {
  nif: '',
  niss: '',
  address: '',
  postal_code: '',
  city: '',
  primavera_company: '',
  primavera_code: '',
  contract_daily_hours: '8',
};

type Values = typeof EMPTY & { company_id: string };

// Os mesmos campos da ficha (createEmployeeSchema e updateEmployeeSchema usam primaveraEmployeeFields).
const schema = z.object({ ...primaveraEmployeeFields, company_id: z.string() });

interface HarnessProps {
  mode: 'create' | 'edit';
  initial: typeof EMPTY;
  onSave: (details: PrimaveraDetails) => void;
}

/** Só a parte PRIMAVERA da ficha: o mesmo schema, o mesmo pré-preenchimento e o mesmo envio. */
const Harness: React.FC<HarnessProps> = ({ mode, initial, onSave }) => {
  const form = useForm<Values>({
    resolver: safeZodResolver<Values>(schema),
    defaultValues: { ...initial, company_id: '' },
  });
  const companyId = form.watch('company_id');
  // Como na ficha: lido no render para o react-hook-form seguir os campos mudados.
  const { dirtyFields } = form.formState;
  const { primaveraCompanies } = useEmployeePrimavera({
    isEditMode: mode === 'edit',
    companyId,
    companies: COMPANIES,
    form,
  });
  const submit = form.handleSubmit(data => onSave(buildPrimaveraDetails(data, mode, dirtyFields)));
  return (
    <form onSubmit={submit}>
      <select aria-label="Empresa" {...form.register('company_id')}>
        <option value="">—</option>
        {COMPANIES.map(company => (
          <option key={company.id} value={company.id}>
            {company.name}
          </option>
        ))}
      </select>
      <EmployeePrimaveraSection
        register={form.register}
        control={form.control}
        errors={form.formState.errors as FieldErrors}
        primaveraCompanies={primaveraCompanies}
        companyName={COMPANIES.find(company => company.id === companyId)?.name}
      />
      <button type="submit">Guardar</button>
    </form>
  );
};

const entity = () => screen.getByLabelText('Entidade patronal (PRIMAVERA)') as HTMLSelectElement;
const save = () => act(async () => fireEvent.click(screen.getByText('Guardar')));

describe('EmployeePrimaveraSection', () => {
  it('mostra os 8 campos, a lista lida da BD e a nota das horas', () => {
    render(<Harness mode="edit" initial={EXISTING} onSave={vi.fn()} />);
    for (const label of [
      'NIF',
      'Nº Segurança Social',
      'Morada',
      'Código postal',
      'Localidade',
      'Código PRIMAVERA',
      'Horas por dia (contrato)',
    ])
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    expect(entity().value).toBe('REALIZE');
    expect([...entity().options].map(option => option.text)).toEqual([
      'Sem entidade patronal',
      'Realize Consultadoria, Lda',
      'URBANGO, LDA',
    ]);
    expect(screen.getByText('8 = tempo inteiro; menos = part-time')).toBeInTheDocument();
  });

  it('aplica a máscara 0000-000 ao código postal', () => {
    render(<Harness mode="edit" initial={EMPTY} onSave={vi.fn()} />);
    const postal = screen.getByLabelText('Código postal') as HTMLInputElement;
    fireEvent.change(postal, { target: { value: '1000123' } });
    expect(postal.value).toBe('1000-123');
  });

  it('mostra os erros de validação em pt-PT e não grava', async () => {
    const onSave = vi.fn();
    render(<Harness mode="edit" initial={EMPTY} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('NIF'), { target: { value: '123' } });
    fireEvent.change(screen.getByLabelText('Horas por dia (contrato)'), {
      target: { value: '13' },
    });
    await save();
    expect(await screen.findByText('O NIF tem de ter 9 dígitos')).toBeInTheDocument();
    expect(
      screen.getByText('As horas por dia têm de ser mais de 0 e no máximo 12')
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('em edição só envia o que mudou (os valores existentes não são reescritos)', async () => {
    const onSave = vi.fn();
    render(<Harness mode="edit" initial={EXISTING} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Localidade'), { target: { value: 'Leiria' } });
    await save();
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ city: 'Leiria' }));
  });

  it('o Código PRIMAVERA é só de leitura e gravar não o muda', async () => {
    const onSave = vi.fn();
    render(<Harness mode="edit" initial={EXISTING} onSave={onSave} />);
    const code = screen.getByLabelText('Código PRIMAVERA') as HTMLInputElement;
    expect(code).toHaveAttribute('readonly');
    expect(code).toHaveAttribute('placeholder', 'Automático');
    expect(
      screen.getByText(
        'Preenchido automaticamente quando o colaborador é importado para o PRIMAVERA.'
      )
    ).toBeInTheDocument();
    await save();
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({}));
  });

  it('em edição um campo limpo grava null; sem mudanças não envia nada', async () => {
    const onSave = vi.fn();
    const { unmount } = render(<Harness mode="edit" initial={EXISTING} onSave={onSave} />);
    await save();
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({}));
    unmount();

    onSave.mockClear();
    render(<Harness mode="edit" initial={EXISTING} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Nº Segurança Social'), { target: { value: '' } });
    fireEvent.change(entity(), { target: { value: '' } });
    await save();
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({ niss: null, primavera_company: null })
    );
  });

  it('ao criar pré-preenche a entidade patronal da empresa escolhida', async () => {
    render(<Harness mode="create" initial={EMPTY} onSave={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Empresa'), { target: { value: 'c-urbango' } });
    await waitFor(() => expect(entity().value).toBe('PROP'));
    expect(screen.getByText(/Empresa na Realize: Urbango/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Empresa'), { target: { value: 'c-outra' } });
    await waitFor(() => expect(entity().value).toBe(''));
  });

  it('ao criar o admin pode mudar a entidade e a escolha fica ao trocar de empresa', async () => {
    const onSave = vi.fn();
    render(<Harness mode="create" initial={EMPTY} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Empresa'), { target: { value: 'c-realize' } });
    await waitFor(() => expect(entity().value).toBe('REALIZE'));
    fireEvent.change(entity(), { target: { value: 'PROP' } });
    fireEvent.change(screen.getByLabelText('Empresa'), { target: { value: 'c-outra' } });
    await waitFor(() => expect(entity().value).toBe('PROP'));
    await save();
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ primavera_company: 'PROP', contract_daily_hours: 8 })
      )
    );
  });

  it('horas diferentes por dia: liga com as horas por dia e grava os 7 dias', async () => {
    const onSave = vi.fn();
    render(
      <Harness mode="edit" initial={{ ...EXISTING, contract_daily_hours: '4' }} onSave={onSave} />
    );
    expect(screen.queryByLabelText('Horas de terça-feira')).toBeNull();
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Horas diferentes em cada dia da semana' })
    );
    expect((screen.getByLabelText('Horas de segunda-feira') as HTMLInputElement).value).toBe('4');
    expect((screen.getByLabelText('Horas de sábado') as HTMLInputElement).value).toBe('0');
    fireEvent.change(screen.getByLabelText('Horas de terça-feira'), { target: { value: '8' } });
    await save();
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({ contract_weekday_hours: [4, 8, 4, 4, 4, 0, 0] })
    );
  });
});
