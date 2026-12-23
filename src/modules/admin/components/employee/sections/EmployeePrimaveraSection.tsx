import { Controller, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { RzSelect } from '@/modules/workspace/components/RzSelect';
import { formatPostalCode } from '../../../lib/employeeDetails';
import type { PrimaveraCompany } from '../../../services/primaveraService';
import { Field } from '../FormSection';
import { ContractWeekdayHoursField } from './ContractWeekdayHoursField';

interface EmployeePrimaveraSectionProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: UseFormRegister<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<any>;
  errors: FieldErrors;
  /** Entidades patronais ativas (primavera_companies). */
  primaveraCompanies: PrimaveraCompany[];
  /** Nome da empresa da ficha (secção Trabalho), para não a confundir com a entidade patronal. */
  companyName?: string;
  /**
   * Só um grupo: entidade patronal e código, NIF e NISS, morada, ou horas do contrato (a ficha
   * reparte-os por Dados pessoais e Trabalho). Sem isto, tudo.
   */
  part?: 'employer' | 'fiscal' | 'address' | 'contract';
}

const errorOf = (errors: FieldErrors, field: string) =>
  errors[field]?.message as string | undefined;

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background';

/** NIF, NISS, morada, entidade patronal e código PRIMAVERA, horas por dia do contrato. */
export const EmployeePrimaveraSection = ({
  register,
  control,
  errors,
  primaveraCompanies,
  companyName,
  part,
}: EmployeePrimaveraSectionProps) => {
  const show = (group: NonNullable<typeof part>) => !part || part === group;
  const dailyHours = (
    <>
      <Field
        htmlFor="emp-daily-hours"
        label="Horas por dia (contrato)"
        error={errorOf(errors, 'contract_daily_hours')}
        hint="8 = tempo inteiro; menos = part-time"
      >
        <Input
          id="emp-daily-hours"
          {...register('contract_daily_hours')}
          inputMode="decimal"
          maxLength={5}
        />
      </Field>
      <ContractWeekdayHoursField
        control={control}
        error={errorOf(errors, 'contract_weekday_hours')}
      />
    </>
  );
  // Sozinho (na secção Trabalho, ao lado da data de admissão): sem grelha própria.
  if (part === 'contract') return dailyHours;
  const postalField = register('postal_code');
  const options = [
    { value: '', label: 'Sem entidade patronal' },
    ...primaveraCompanies.map(company => ({ value: company.code, label: company.name })),
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {show('fiscal') && (
        <>
          <Field htmlFor="emp-nif" label="NIF" error={errorOf(errors, 'nif')}>
            <Input id="emp-nif" {...register('nif')} inputMode="numeric" maxLength={9} />
          </Field>
          <Field htmlFor="emp-niss" label="Nº Segurança Social" error={errorOf(errors, 'niss')}>
            <Input id="emp-niss" {...register('niss')} inputMode="numeric" maxLength={11} />
          </Field>
        </>
      )}
      {show('address') && (
        <>
          <Field
            htmlFor="emp-address"
            label="Morada"
            error={errorOf(errors, 'address')}
            className="md:col-span-2"
          >
            <Input id="emp-address" {...register('address')} maxLength={200} />
          </Field>
          <Field htmlFor="emp-postal" label="Código postal" error={errorOf(errors, 'postal_code')}>
            <Input
              id="emp-postal"
              {...postalField}
              onChange={e => {
                e.target.value = formatPostalCode(e.target.value);
                postalField.onChange(e);
              }}
              placeholder="0000-000"
              inputMode="numeric"
              maxLength={8}
            />
          </Field>
          <Field htmlFor="emp-city" label="Localidade" error={errorOf(errors, 'city')}>
            <Input id="emp-city" {...register('city')} maxLength={80} />
          </Field>
        </>
      )}
      {show('employer') && (
        <>
          <Field
            label="Entidade patronal (PRIMAVERA)"
            error={errorOf(errors, 'primavera_company')}
            hint={
              companyName
                ? `Empresa na Realize: ${companyName}. A entidade patronal é a que processa o salário.`
                : 'A entidade que processa o salário no PRIMAVERA.'
            }
          >
            <Controller
              control={control}
              name="primavera_company"
              render={({ field }) => (
                <RzSelect
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  options={
                    // Uma entidade que deixou de estar ativa continua visível na ficha que a tem.
                    field.value &&
                    primaveraCompanies.length > 0 &&
                    !options.some(option => option.value === field.value)
                      ? [...options, { value: field.value, label: `${field.value} (inativa)` }]
                      : options
                  }
                  ariaLabel="Entidade patronal (PRIMAVERA)"
                  placeholder="Sem entidade patronal"
                  className={SELECT_CLASS}
                />
              )}
            />
          </Field>
          <Field
            htmlFor="emp-primavera-code"
            label="Código PRIMAVERA"
            error={errorOf(errors, 'primavera_code')}
            hint="Preenchido automaticamente quando o colaborador é importado para o PRIMAVERA."
          >
            <Input
              id="emp-primavera-code"
              {...register('primavera_code')}
              readOnly
              placeholder="Automático"
              className="cursor-default bg-muted/40 text-muted-foreground"
            />
          </Field>
        </>
      )}
      {show('contract') && dailyHours}
    </div>
  );
};
