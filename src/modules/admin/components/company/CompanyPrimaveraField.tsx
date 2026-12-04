import React from 'react';
import { RzSelect } from '@/modules/workspace/components/RzSelect';
import { usePrimaveraCompanies } from '../../hooks/usePrimaveraCompanies';

interface CompanyPrimaveraFieldProps {
  /** Código da entidade patronal ('' = nenhuma). */
  value: string;
  onChange: (value: string) => void;
}

/**
 * Entidade patronal por omissão (PRIMAVERA) da empresa: pré-preenche a dos colaboradores novos.
 * A lista vem de primavera_companies (só ativas); aqui não se criam nem editam entidades.
 */
export const CompanyPrimaveraField: React.FC<CompanyPrimaveraFieldProps> = ({
  value,
  onChange,
}) => {
  const { companies, isLoading, error } = usePrimaveraCompanies();
  const options = [
    { value: '', label: isLoading ? 'A carregar…' : 'Sem entidade patronal' },
    ...companies.map(company => ({ value: company.code, label: company.name })),
  ];
  // Uma entidade que deixou de estar ativa continua visível na empresa que a tem.
  if (value && companies.length > 0 && !options.some(option => option.value === value)) {
    options.push({ value, label: `${value} (inativa)` });
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium">
        Entidade patronal por omissão (PRIMAVERA)
      </span>
      <RzSelect
        value={value}
        onChange={onChange}
        options={options}
        ariaLabel="Entidade patronal por omissão (PRIMAVERA)"
        placeholder="Sem entidade patronal"
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
      />
      <p className="mt-1 text-xs text-muted-foreground">
        {error ?? 'Sugerida ao criar colaboradores desta empresa; pode mudar-se em cada ficha.'}
      </p>
    </div>
  );
};
