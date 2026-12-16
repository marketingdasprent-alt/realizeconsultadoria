import React from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { pt } from 'date-fns/locale';
import { MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SupportTicket } from '@/hooks/useAdminTickets';
import type { SupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { UserAvatar } from '@/modules/workspace/components/UserAvatar';
import {
  isDone,
  PRIORITY_LABELS,
  shortName,
  turnText,
  type TicketActivity,
} from '../../lib/supportTickets';
import { AssigneeAvatar } from './AssigneeAvatar';

interface SupportTicketListProps {
  tickets: SupportTicket[];
  activityOf: (ticket: SupportTicket) => TicketActivity;
  selectedId: string | null;
  onSelect: (ticket: SupportTicket) => void;
  departmentName: (id: string | null) => string | null;
  people: SupportPeople;
  /** Ids de quem está a ver a lista, contas unificadas incluídas. */
  myIds: readonly string[];
  /** Os pedidos que a própria pessoa abriu: mostra quem responde em vez de quem pediu. */
  isOwnRequests: boolean;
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
  people,
  myIds,
  isOwnRequests,
}) => {
  if (!tickets.length)
    return (
      <div className="flex flex-col items-center px-6 py-16 text-center text-rz-muted">
        <MessageSquare className="h-10 w-10 opacity-50" />
        <p className="mt-3 text-[14px]">Nenhum ticket com estes filtros.</p>
      </div>
    );

  return (
    <ul className="space-y-1 p-2">
      {tickets.map(ticket => {
        const activity = activityOf(ticket);
        const dept = departmentName(ticket.department_id);
        const assigneeId = ticket.assignee_user_id ?? null;
        const assigneeName = people.nameOf(assigneeId);
        const done = isDone(ticket.status);
        const isMine = !!assigneeId && myIds.includes(assigneeId);
        // Clientes da Realize Mail não têm ficha: o nome vem no próprio ticket.
        const requester =
          ticket.employees?.name ??
          ticket.requester_name ??
          ticket.requester_email ??
          'Colaborador';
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
              {isOwnRequests ? (
                <AssigneeAvatar
                  name={assigneeId ? (assigneeName ?? '·') : null}
                  photo={people.photoOf(assigneeId)}
                  className="mt-0.5"
                  decorative
                />
              ) : (
                <UserAvatar
                  name={requester}
                  userId={ticket.employees?.user_id ?? ticket.requester_user_id}
                  className="mt-0.5"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p
                    className={cn(
                      'min-w-0 flex-1 truncate text-[14px]',
                      activity.awaiting ? 'font-bold' : 'font-semibold'
                    )}
                  >
                    {isOwnRequests ? (dept ?? 'Suporte') : requester}
                  </p>
                  <time
                    dateTime={activity.lastActivityAt}
                    className={cn(
                      'shrink-0 text-[11.5px]',
                      isLate ? 'font-semibold text-red-700' : 'text-rz-muted'
                    )}
                  >
                    {formatDistanceToNowStrict(new Date(activity.lastActivityAt), {
                      locale: pt,
                      addSuffix: true,
                    })}
                  </time>
                </div>
                {/* O assunto é muitas vezes "Outro": com o início da mensagem já se sabe do que trata. */}
                <p className="mt-0.5 truncate text-[12.5px] text-rz-muted">
                  <span className="font-semibold text-rz-ink">{ticket.subject}</span>{' '}
                  <span>{ticket.message}</span>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
                  {!done && !assigneeId && (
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
                    {turnText(activity, { isMine, isOwnRequest: isOwnRequests })}
                  </span>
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
                  {dept && !isOwnRequests && <span className="text-rz-muted">{dept}</span>}
                </p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
};
