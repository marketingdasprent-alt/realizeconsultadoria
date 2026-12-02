import { useState } from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandInput,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { getCountryOptions, isListedCountry } from '@/lib/countries';
import { fold } from '@/lib/text';
import { cn } from '@/lib/utils';

interface CountryComboboxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  onBlur?: () => void;
}

/**
 * Escolha de um país da lista, com pesquisa (sem acentos). Um valor antigo da ficha que não é
 * um país da lista (ex.: «BRASILEIRO», escrito à mão) continua visível, para não se perder.
 */
export const CountryCombobox = ({
  value,
  onChange,
  placeholder = 'Escolher país',
  id,
  disabled,
  onBlur,
}: CountryComboboxProps) => {
  const [open, setOpen] = useState(false);
  const { featured, others } = getCountryOptions();
  const legacy = value && !isListedCountry(value) ? value : null;
  const isSelected = (name: string) => !!value && fold(name) === fold(value);

  const pick = (name: string) => {
    onChange(name);
    setOpen(false);
  };

  const item = (name: string) => (
    <CommandItem key={name} value={name} onSelect={() => pick(name)}>
      <Check className={cn('mr-2 h-4 w-4', isSelected(name) ? 'opacity-100' : 'opacity-0')} />
      {name}
      {isSelected(name) && <span className="sr-only"> (selecionado)</span>}
    </CommandItem>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* O «Limpar» fica ao lado do botão (não dentro dele) para ser focável com o teclado. */}
      <div className="relative">
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            onBlur={onBlur}
            className={cn(
              'w-full justify-between font-normal',
              value ? 'pr-14' : 'pr-3 text-muted-foreground'
            )}
          >
            <span className="truncate">{value || placeholder}</span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        {value && !disabled && (
          <button
            type="button"
            aria-label="Limpar"
            onClick={() => onChange('')}
            className="absolute right-8 top-1/2 -translate-y-1/2 rounded-sm p-0.5 opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command
          label="País"
          filter={(itemValue, query) => (fold(itemValue).includes(fold(query)) ? 1 : 0)}
        >
          <CommandInput placeholder="Procurar país…" />
          <CommandList>
            <CommandEmpty>Nenhum país encontrado.</CommandEmpty>
            {legacy && (
              <CommandGroup>
                <CommandItem value={legacy} onSelect={() => pick(legacy)}>
                  <Check className="mr-2 h-4 w-4" />
                  {legacy}{' '}
                  <span className="ml-1 text-xs text-muted-foreground">(fora da lista)</span>
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup heading="Mais usados">{featured.map(item)}</CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Todos os países">{others.map(item)}</CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
