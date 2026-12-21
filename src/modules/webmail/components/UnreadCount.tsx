import React from 'react';

/** Número de emails por ler (nada quando é 0). */
export const UnreadCount: React.FC<{ value?: number | null }> = ({ value }) =>
  value ? (
    <span
      className="shrink-0 rounded-full bg-rz-primary-soft px-1.5 py-px text-[11.5px] font-bold tabular-nums text-rz-primary"
      aria-label={`${value} por ler`}
    >
      {value > 999 ? '999+' : value}
    </span>
  ) : null;
