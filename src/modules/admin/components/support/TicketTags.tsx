import React from 'react';
import { cn } from '@/lib/utils';
import { PRIORITY_LABELS } from '../../lib/supportTickets';

/** Sistema do ticket (ex.: WeGest), em cor lisa: é o primeiro que se vê na lista e no ticket. */
export const SystemTag: React.FC<{ name: string; tint: string; className?: string }> = ({
  name,
  tint,
  className,
}) => (
  <span
    title={`Sistema: ${name}`}
    className={cn(
      'relative inline-block max-w-[9rem] shrink-0 truncate rounded-lg px-2 py-0.5 text-[11.5px] font-bold text-white',
      tint,
      className
    )}
  >
    <span className="sr-only">Sistema </span>
    {name}
  </span>
);

const PRIORITY_CHIP: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
};

/** Só o que é alto ou urgente se destaca; as outras prioridades não mostram nada. */
export const PriorityTag: React.FC<{ priority: string }> = ({ priority }) =>
  PRIORITY_CHIP[priority] ? (
    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', PRIORITY_CHIP[priority])}>
      {PRIORITY_LABELS[priority]}
    </span>
  ) : null;
