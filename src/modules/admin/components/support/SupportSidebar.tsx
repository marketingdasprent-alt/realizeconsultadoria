import React from 'react';
import { cn } from '@/lib/utils';
import type { SupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { shortName, type QueueFilter, type TeamGroup } from '../../lib/supportTickets';
import { AssigneeAvatar } from './AssigneeAvatar';
import { OWN_QUEUE, TEAM_QUEUES, type MainQueue, type QueueInfo } from './supportQueues';

interface SupportSidebarProps {
  queue: QueueFilter;
  onQueue: (queue: MainQueue) => void;
  counts: Record<MainQueue, number>;
  /** Mostra a fila dos pedidos que a própria pessoa abriu. */
  showOwnQueue: boolean;
  /** Ids de quem está a ver o ecrã, para marcar "(eu)" na equipa. */
  myIds: readonly string[];
  /** Quem pertence a cada departamento em vista, com os tickets abertos de cada pessoa. */
  teams: TeamGroup[];
  people: SupportPeople;
  /** Pessoa escolhida na equipa (só os tickets abertos dela). */
  personId: string | null;
  onPerson: (userId: string | null) => void;
}

const HEADING = 'px-2 pb-1 text-[11.5px] font-bold text-rz-muted';

/** Filas do suporte, pedidos próprios e a equipa de cada departamento (só em ecrãs largos). */
export const SupportSidebar: React.FC<SupportSidebarProps> = ({
  queue,
  onQueue,
  counts,
  showOwnQueue,
  myIds,
  teams,
  people,
  personId,
  onPerson,
}) => {
  const renderQueue = (item: QueueInfo) => {
    const active = queue === item.key && !personId;
    const isWarning = item.key === 'unassigned' && counts.unassigned > 0 && !active;
    return (
      <li key={item.key}>
        <button
          type="button"
          onClick={() => onQueue(item.key)}
          aria-current={active ? 'true' : undefined}
          title={item.hint}
          className={cn(
            'flex w-full items-center justify-between rounded-full px-3 py-1.5 text-[13.5px] font-semibold transition-colors',
            active ? 'bg-rz-ink text-white' : 'text-rz-ink hover:bg-rz-canvas'
          )}
        >
          {item.label}
          {/* Na fila ativa herda a cor do botão: no escuro o fundo é claro e o texto preto. */}
          <span
            className={cn(
              'text-[12px]',
              !active && !isWarning && 'text-rz-muted',
              isWarning && 'rounded-full bg-amber-100 px-2 font-bold text-amber-800'
            )}
          >
            {counts[item.key]}
          </span>
        </button>
      </li>
    );
  };

  return (
    <nav
      aria-label="Filas do suporte"
      className="rz-scroll hidden w-[220px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-rz-line p-4 xl:flex"
    >
      <div>
        <p className={HEADING}>Tickets a tratar</p>
        <ul className="space-y-0.5">{TEAM_QUEUES.map(renderQueue)}</ul>
      </div>
      {showOwnQueue && (
        <div>
          <p className={HEADING}>Como colaborador</p>
          <ul>{renderQueue(OWN_QUEUE)}</ul>
        </div>
      )}
      {teams.map(group => (
        <div key={group.id}>
          <p className={HEADING}>{group.name ? `Equipa de ${group.name}` : 'Equipa'}</p>
          {group.people.length === 0 && (
            <p className="px-2 text-[12px] text-rz-muted">Ainda sem membros</p>
          )}
          <ul className="space-y-0.5">
            {group.people.map(person => {
              const name = people.nameOf(person.userId);
              const active = personId === person.userId;
              return (
                <li key={person.userId}>
                  <button
                    type="button"
                    onClick={() => onPerson(active ? null : person.userId)}
                    disabled={person.count === 0 && !active}
                    aria-pressed={active}
                    title={name ? `Ver só os tickets abertos de ${name}` : undefined}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-full px-2 py-1 text-[13px] font-semibold transition-colors disabled:cursor-default disabled:opacity-60',
                      active
                        ? 'bg-rz-primary-soft text-rz-ink'
                        : 'text-rz-ink hover:bg-rz-canvas disabled:hover:bg-transparent'
                    )}
                  >
                    <AssigneeAvatar
                      name={name ?? '·'}
                      photo={people.photoOf(person.userId)}
                      size="xs"
                    />
                    <span className="min-w-0 flex-1 truncate text-left">
                      {name ? shortName(name) : '…'}
                      {myIds.includes(person.userId) && (
                        <span className="font-medium text-rz-muted"> (eu)</span>
                      )}
                    </span>
                    <span className="text-[12px] font-medium text-rz-muted">{person.count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
};
