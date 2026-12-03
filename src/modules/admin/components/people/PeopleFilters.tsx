import React from 'react';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCompanyScope } from '../../context/CompanyScopeContext';
import { SCOPE_ALL, companyScope, groupScope } from '../../lib/companyScope';

const ALL_DEPARTMENTS = '__todos__';

const TRIGGER =
  'h-10 w-full rounded-full border-0 bg-white px-4 text-[13px] font-semibold text-rz-ink ring-1 ring-rz-line focus:ring-2 focus:ring-rz-primary focus:ring-offset-0 sm:w-auto sm:min-w-[210px]';

interface PeopleFiltersProps {
  /** Departamentos a escolher (sem lista quando há só um). */
  departments: string[];
  department: string | null;
  onDepartmentChange: (value: string | null) => void;
  /** Interruptor de vista (Cartões / Tabela), à direita. */
  viewSwitch: React.ReactNode;
}

/**
 * Filtros do Diretório numa só linha: empresa ou grupo (o âmbito do menu da sessão), departamento e,
 * à direita, a vista. Listas em vez de filas de etiquetas: cabem todas as empresas sem cortar nomes.
 */
export const PeopleFilters: React.FC<PeopleFiltersProps> = ({
  departments,
  department,
  onDepartmentChange,
  viewSwitch,
}) => {
  const scope = useCompanyScope();
  return (
    <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
      {scope.hasChoice && (
        <Select value={scope.scope} onValueChange={scope.setScope}>
          <SelectTrigger aria-label="Empresa" className={TRIGGER}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SCOPE_ALL}>Todas as empresas</SelectItem>
            {scope.groups.length > 0 && (
              <SelectGroup>
                <SelectLabel>Grupos</SelectLabel>
                {scope.groups.map(group => (
                  <SelectItem key={group.id} value={groupScope(group.id)}>
                    {group.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            )}
            <SelectGroup>
              <SelectLabel>Empresas</SelectLabel>
              {scope.companies.map(company => (
                <SelectItem key={company.id} value={companyScope(company.id)}>
                  {company.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      {departments.length > 1 && (
        <Select
          value={department ?? ALL_DEPARTMENTS}
          onValueChange={value => onDepartmentChange(value === ALL_DEPARTMENTS ? null : value)}
        >
          <SelectTrigger aria-label="Departamento" className={TRIGGER}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_DEPARTMENTS}>Todos os departamentos</SelectItem>
            {departments.map(dep => (
              <SelectItem key={dep} value={dep}>
                {dep}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <div className="self-start sm:ml-auto sm:self-auto">{viewSwitch}</div>
    </div>
  );
};
