import React from 'react';
import { cn } from '@/lib/utils';
import type { SupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { shortName, type QueueFilter } from '../../lib/supportTickets';
import { AssigneeAvatar } from './AssigneeAvatar';
import { QUEUES, type MainQueue } from './supportQueues';

interface SupportSidebarProps {
  queue: QueueFilter;
  onQueue: (queue: MainQueue) => void;
  counts: Record<MainQueue, number>;
  workload: { userId: string; count: number }[];
  people: SupportPeople;
  /** Pessoa escolhida em "Equipa · em curso" (só os tickets dela). */
  personId: string | null;
  onPerson: (userId: string | null) => void;
}

/** Filas com contadores e a carga de cada pessoa da equipa (só em ecrãs largos). */
export const SupportSidebar: React.FC<SupportSidebarProps> = ({
  queue,
  onQueue,
  counts,
  workload,
  people,
  personId,
  onPerson,
}) => (
  <nav
    aria-label="Filas do suporte"
    className="rz-scroll hidden w-[210px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-rz-line p-4 xl:flex"
  >
    <div>
      <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-rz-muted">
        Filas
      </p>
      <ul className="space-y-0.5">
        {QUEUES.map(item => {
          const active = queue === item.key && !personId;
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => onQueue(item.key)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'flex w-full items-center justify-between rounded-full px-3 py-2 text-[13.5px] font-semibold transition-colors',
                  active ? 'bg-rz-ink text-white' : 'text-rz-ink hover:bg-rz-canvas'
                )}
              >
                {item.label}
                <span
                  className={cn(
                    'text-[12px]',
                    active ? 'text-white/70' : 'text-rz-muted',
                    item.key === 'unassigned' &&
                      counts.unassigned > 0 &&
                      !active &&
                      'rounded-full bg-amber-100 px-2 font-bold text-amber-800'
                  )}
                >
                  {counts[item.key]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
    {workload.length > 0 && (
      <div>
        <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-rz-muted">
          Equipa · em curso
        </p>
        <ul className="space-y-0.5">
          {workload.map(person => {
            const name = people.nameOf(person.userId);
            const active = personId === person.userId;
            return (
              <li key={person.userId}>
                <button
                  type="button"
                  onClick={() => onPerson(active ? null : person.userId)}
                  aria-pressed={active}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-full px-2 py-1.5 text-[13px] font-semibold transition-colors',
                    active ? 'bg-rz-primary-soft text-rz-ink' : 'text-rz-ink hover:bg-rz-canvas'
                  )}
                >
                  <AssigneeAvatar
                    name={name ?? '·'}
                    photo={people.photoOf(person.userId)}
                    size="xs"
                  />
                  <span className="min-w-0 flex-1 truncate text-left">
                    {name ? shortName(name) : '…'}
                  </span>
                  <span className="text-[12px] font-medium text-rz-muted">{person.count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    )}
  </nav>
);
