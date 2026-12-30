import React from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { pt } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';
import type { SupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { UnreadPill } from '@/modules/support/components/UnreadPill';
import type { UnreadByTicket } from '@/modules/support/lib/ticketNotices';
import { UserAvatar } from '@/modules/workspace/components/UserAvatar';
import {
  isDone,
  PRIORITY_LABELS,
  shortName,
  turnText,
  type TicketActivity,
} from '../../lib/supportTickets';

interface SupportTicketListProps {
  tickets: SupportTicket[];
  activityOf: (ticket: SupportTicket) => TicketActivity;
  selectedId: string | null;
  onSelect: (ticket: SupportTicket) => void;
  departmentName: (id: string | null) => string | null;
  /** Nome do sistema do ticket (ex.: WeGest). */
  systemName: (id: string | null | undefined) => string | null;
  people: SupportPeople;
  /** Ids de quem está a ver a lista, contas unificadas incluídas. */
  myIds: readonly string[];
  /** Novidades por ver em cada ticket. */
  unread: UnreadByTicket;
  /** Marca os que não têm responsável (desnecessário quando a lista já está separada por isso). */
  markUnassigned?: boolean;
  /** Mostra há quanto tempo foi pedido (a ordem da lista) em vez da última mensagem. */
  showRequestDate?: boolean;
}

const PRIORITY_CHIP: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
};

/** Lista de tickets: quem pediu, o quê, e de quem é a vez de responder. */
export const SupportTicketList: React.FC<SupportTicketListProps> = ({
  tickets,
  activityOf,
  selectedId,
  onSelect,
  departmentName,
  systemName,
  people,
  myIds,
  unread,
  markUnassigned = false,
  showRequestDate = false,
}) => {
  return (
    <ul className="space-y-1 p-2">
      {tickets.map(ticket => {
        const activity = activityOf(ticket);
        const dept = departmentName(ticket.department_id);
        const system = systemName(ticket.system_id);
        const assigneeId = ticket.assignee_user_id ?? null;
        const assigneeName = people.nameOf(assigneeId);
        const unreadCount = unread.get(ticket.id) ?? 0;
        const done = isDone(ticket.status);
        const isMine = !!assigneeId && myIds.includes(assigneeId);
        // Clientes da Realize Mail não têm ficha: o nome vem no próprio ticket.
        const requester =
          ticket.employees?.name ??
          ticket.requester_name ??
          ticket.requester_email ??
          'Colaborador';
        // Com novidades conta quando chegaram, não a data do pedido.
        const isRequestDate = showRequestDate && unreadCount === 0;
        const shownAt = isRequestDate ? ticket.created_at : activity.lastActivityAt;
        const isLate = activity.awaiting && activity.waitingDays >= 7;
        return (
          <li key={ticket.id}>
            <button
              type="button"
              onClick={() => onSelect(ticket)}
              aria-current={selectedId === ticket.id ? 'true' : undefined}
              className={cn(
                'flex w-full items-start gap-3 rounded-[20px] p-3 text-left transition-colors',
                selectedId === ticket.id
                  ? 'bg-rz-primary-soft ring-1 ring-rz-primary/30'
                  : 'hover:bg-rz-canvas'
              )}
            >
              <UserAvatar
                name={requester}
                userId={ticket.employees?.user_id ?? ticket.requester_user_id}
                className="mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p
                    className={cn(
                      'min-w-0 flex-1 truncate text-[14px]',
                      activity.awaiting ? 'font-bold' : 'font-semibold'
                    )}
                  >
                    {requester}
                  </p>
                  <time
                    dateTime={shownAt}
                    className={cn(
                      'shrink-0 text-[11.5px]',
                      isLate && !showRequestDate
                        ? 'font-semibold text-red-700'
                        : unreadCount > 0
                          ? 'font-semibold text-rz-primary'
                          : 'text-rz-muted'
                    )}
                  >
                    {isRequestDate && 'Pedido '}
                    {formatDistanceToNowStrict(new Date(shownAt), {
                      locale: pt,
                      addSuffix: true,
                    })}
                  </time>
                </div>
                {/* O assunto é muitas vezes "Outro": com o início da mensagem já se sabe do que trata. */}
                <div className="mt-0.5 flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-[12.5px] text-rz-muted">
                    <span className="font-semibold text-rz-ink">{ticket.subject}</span>{' '}
                    <span>{ticket.message}</span>
                  </p>
                  <UnreadPill count={unreadCount} label={activity.isNew ? 'Novo' : undefined} />
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
                  {markUnassigned && !done && !assigneeId && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      Sem responsável
                    </span>
                  )}
                  {!done && assigneeId && !isMine && (
                    <span className="font-semibold text-rz-ink">
                      {assigneeName ? `${shortName(assigneeName)} responde` : 'Atribuído'}
                    </span>
                  )}
                  <span
                    className={
                      done
                        ? 'font-semibold text-emerald-700'
                        : isMine && activity.awaiting
                          ? 'font-semibold text-rz-primary'
                          : 'text-rz-muted'
                    }
                  >
                    {turnText(activity, { isMine })}
                  </span>
                  {showRequestDate && isLate && (
                    <span className="font-semibold text-red-700">
                      há {activity.waitingDays} dias
                    </span>
                  )}
                  {!done && PRIORITY_CHIP[ticket.priority] && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-bold',
                        PRIORITY_CHIP[ticket.priority]
                      )}
                    >
                      {PRIORITY_LABELS[ticket.priority]}
                    </span>
                  )}
                  {system && (
                    <span className="rounded-full bg-rz-primary-soft px-2 py-0.5 text-[11px] font-bold text-rz-primary">
                      {system}
                    </span>
                  )}
                  {ticket.companies?.name && (
                    <span className="text-rz-muted">{ticket.companies.name}</span>
                  )}
                  {dept && <span className="text-rz-muted">{dept}</span>}
                </p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
};
