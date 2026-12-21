import React from 'react';
import { cn } from '@/lib/utils';

interface TicketChoiceChipsProps {
  label: string;
  /** Texto pequeno ao lado do título (ex.: "opcional"). */
  hint?: string;
  options: { id: string; label: string }[];
  value: string;
  /** Recebe o id carregado (quem usa decide se carregar outra vez na escolhida a tira). */
  onChange: (id: string) => void;
  emptyText: string;
}

const CHIP = 'rounded-full px-4 py-2 text-[13px] font-semibold transition-colors';

/** Uma escolha do novo pedido em botões (assunto, sistema). */
export const TicketChoiceChips: React.FC<TicketChoiceChipsProps> = ({
  label,
  hint,
  options,
  value,
  onChange,
  emptyText,
}) => (
  <div role="group" aria-label={hint ? `${label} (${hint})` : label}>
    <span className="mb-2 block text-[13px] font-bold">
      {label}
      {hint && <span className="ml-1.5 font-semibold text-rz-muted">{hint}</span>}
    </span>
    <div className="flex flex-wrap gap-2">
      {options.map(option => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            CHIP,
            value === option.id
              ? 'bg-rz-primary text-white'
              : 'bg-rz-canvas hover:bg-rz-primary-soft'
          )}
        >
          {option.label}
        </button>
      ))}
      {!options.length && <p className="text-sm text-rz-muted">{emptyText}</p>}
    </div>
  </div>
);
