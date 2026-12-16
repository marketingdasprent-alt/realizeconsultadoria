import React from 'react';
import { cn } from '@/lib/utils';
import type { SupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { shortName, type QueueFilter, type TeamGroup } from '../../lib/supportTickets';
import { AssigneeAvatar } from './AssigneeAvatar';
import { QUEUES, type MainQueue } from './supportQueues';

interface SupportSidebarProps {
  queue: QueueFilter;
  onQueue: (queue: MainQueue) => void;
  counts: Record<MainQueue, number>;
  /** Ids de quem está a ver o ecrã, para marcar "(eu)" na equipa. */
  myIds: readonly string[];
  /** Quem pertence a cada departamento em vista, com os tickets abertos de cada pessoa. */
  teams: TeamGroup[];
  people: SupportPeople;
}

const HEADING = 'px-2 pb-1 text-[11.5px] font-bold text-rz-muted';

/** Em aberto e resolvidos, e quem é da equipa de cada departamento (só em ecrãs largos). */
export const SupportSidebar: React.FC<SupportSidebarProps> = ({
  queue,
  onQueue,
  counts,
  myIds,
  teams,
  people,
}) => (
  <div className="rz-scroll hidden w-[220px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-rz-line p-4 xl:flex">
    <nav aria-label="Filas de tickets">
      <ul className="space-y-0.5">
        {QUEUES.map(item => {
          const active = queue === item.key;
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => onQueue(item.key)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'flex w-full items-center justify-between rounded-full px-3 py-1.5 text-[13.5px] font-semibold transition-colors',
                  active ? 'bg-rz-ink text-white' : 'text-rz-ink hover:bg-rz-canvas'
                )}
              >
                {item.label}
                {/* Na fila ativa herda a cor do botão: no escuro o fundo é claro e o texto preto. */}
                <span className={cn('text-[12px]', !active && 'text-rz-muted')}>
                  {counts[item.key]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
    {teams.map(group => (
      <section key={group.id} aria-label={group.name ? `Equipa de ${group.name}` : 'Equipa'}>
        <p className={HEADING}>{group.name ? `Equipa de ${group.name}` : 'Equipa'}</p>
        {group.people.length === 0 && (
          <p className="px-2 text-[12px] text-rz-muted">Ainda sem membros</p>
        )}
        <ul className="space-y-0.5">
          {group.people.map(person => {
            const name = people.nameOf(person.userId);
            return (
              <li
                key={person.userId}
                className="flex items-center gap-2.5 px-2 py-1 text-[13px] font-semibold"
              >
                <AssigneeAvatar
                  name={name ?? '·'}
                  photo={people.photoOf(person.userId)}
                  size="xs"
                  decorative
                />
                <span className="min-w-0 flex-1 truncate">
                  {name ? shortName(name) : '…'}
                  {myIds.includes(person.userId) && (
                    <span className="font-medium text-rz-muted"> (eu)</span>
                  )}
                </span>
                <span
                  className="text-[12px] font-medium text-rz-muted"
                  title="Tickets em aberto com esta pessoa"
                >
                  {person.count}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    ))}
  </div>
);
