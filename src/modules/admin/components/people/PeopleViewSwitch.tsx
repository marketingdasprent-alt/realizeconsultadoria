import React from 'react';
import { LayoutGrid, Table2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type PeopleView = 'cartoes' | 'tabela';

const OPTIONS: ReadonlyArray<{ value: PeopleView; label: string; Icon: typeof LayoutGrid }> = [
  { value: 'cartoes', label: 'Cartões', Icon: LayoutGrid },
  { value: 'tabela', label: 'Tabela', Icon: Table2 },
];

interface PeopleViewSwitchProps {
  value: PeopleView;
  onChange: (value: PeopleView) => void;
}

/** Cartões (Diretório) ou Tabela (lista de gestão): só para quem gere colaboradores. */
export const PeopleViewSwitch: React.FC<PeopleViewSwitchProps> = ({ value, onChange }) => (
  <div
    role="group"
    aria-label="Vista"
    className="flex h-11 shrink-0 items-center rounded-full bg-white p-1 ring-1 ring-rz-line"
  >
    {OPTIONS.map(({ value: option, label, Icon }) => (
      <button
        key={option}
        type="button"
        aria-pressed={value === option}
        onClick={() => onChange(option)}
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rz-primary/50',
          value === option ? 'bg-rz-ink text-white' : 'text-rz-muted hover:text-rz-ink'
        )}
      >
        <Icon className="h-4 w-4" aria-hidden />
        {label}
      </button>
    ))}
  </div>
);
