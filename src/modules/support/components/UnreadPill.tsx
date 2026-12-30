import React from 'react';
import { cn } from '@/lib/utils';

interface UnreadPillProps {
  count: number;
  /** Texto em vez do número (ex.: «Novo» num ticket acabado de chegar). */
  label?: string;
  className?: string;
}

/** O que há por ler num ticket, com o mesmo aspeto do número das Mensagens. */
export const UnreadPill: React.FC<UnreadPillProps> = ({ count, label, className }) =>
  count > 0 ? (
    <span
      className={cn(
        'inline-block min-w-[20px] shrink-0 rounded-full bg-rz-primary px-1.5 text-center text-[11px] font-bold leading-5 text-white',
        className
      )}
    >
      {label ?? (count > 99 ? '99+' : count)}
      {!label && <span className="sr-only"> por ler</span>}
    </span>
  ) : null;
