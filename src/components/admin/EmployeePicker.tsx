import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { companyLabel } from '@/lib/companyName';
import { fold } from '@/lib/text';
import { cn } from '@/lib/utils';
import { useActiveCompanies } from '@/modules/admin/context/CompanyScopeContext';

export interface PickableEmployee {
  id: string;
  name: string;
  company_id: string;
}

interface EmployeePickerProps {
  id?: string;
  employees: readonly PickableEmployee[];
  loading?: boolean;
  /** Id do colaborador escolhido ('' = nenhum). */
  value: string;
  onChange: (employeeId: string) => void;
  placeholder: string;
  /** Texto da opção "sem colaborador"; sem isto, é obrigatório escolher alguém. */
  noneLabel?: string;
}

/**
 * Escolha de um colaborador de qualquer empresa, com pesquisa por nome ou empresa. A empresa da
 * ficha aparece ao lado do nome só para distinguir pessoas: não limita a escolha.
 */
export const EmployeePicker = ({
  id,
  employees,
  loading = false,
  value,
  onChange,
  placeholder,
  noneLabel,
}: EmployeePickerProps) => {
  const [open, setOpen] = useState(false);
  const { data: companies } = useActiveCompanies();
  const companyNames = useMemo(
    () => new Map((companies ?? []).map(c => [c.id, companyLabel(c.name)])),
    [companies]
  );
  const selected = employees.find(employee => employee.id === value);

  // Escolhido mas fora da lista (ficha inativa ou sem acesso): não se mostra como "nenhum".
  const missingLabel = loading ? 'A carregar…' : 'Colaborador inativo ou sem acesso';
  const label = selected?.name ?? (value ? missingLabel : (noneLabel ?? placeholder));

  const pick = (employeeId: string) => {
    onChange(employeeId);
    setOpen(false);
  };

  return (
    // modal: dentro de um Dialog, sem isto a lista não rola com a roda do rato.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('w-full justify-between font-normal', !selected && 'text-muted-foreground')}
        >
          <span className="truncate">{label}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Colaboradores"
        className="w-[--radix-popover-trigger-width] p-0"
        align="start"
      >
        <Command
          label="Procurar colaborador"
          filter={(_id, query, keywords) =>
            fold(keywords?.join(' ') ?? '').includes(fold(query)) ? 1 : 0
          }
        >
          <CommandInput placeholder="Procurar por nome ou empresa…" />
          <CommandList>
            <CommandEmpty>
              {loading ? 'A carregar…' : 'Nenhum colaborador encontrado.'}
            </CommandEmpty>
            <CommandGroup>
              {noneLabel && (
                <CommandItem value="none" keywords={[noneLabel]} onSelect={() => pick('')}>
                  <Check className={cn('mr-2 h-4 w-4 shrink-0', value && 'opacity-0')} />
                  {noneLabel}
                </CommandItem>
              )}
              {employees.map(employee => {
                const company = companyNames.get(employee.company_id) ?? '';
                return (
                  <CommandItem
                    key={employee.id}
                    value={employee.id}
                    keywords={[employee.name, company]}
                    onSelect={() => pick(employee.id)}
                  >
                    <Check
                      className={cn('mr-2 h-4 w-4 shrink-0', value !== employee.id && 'opacity-0')}
                    />
                    <span className="min-w-0">
                      <span className="block truncate">{employee.name}</span>
                      {company && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {company}
                        </span>
                      )}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
