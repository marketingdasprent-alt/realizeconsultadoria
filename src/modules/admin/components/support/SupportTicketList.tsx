import React from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { pt } from 'date-fns/locale';
import { MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SupportTicket } from '@/hooks/useAdminTickets';
import type { SupportPeople } from '@/modules/support/hooks/useSupportPeople';
import {
  isDone,
  PRIORITY_LABELS,
  shortName,
  statusLabel,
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
}

const PRIORITY_CHIP: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-rz-canvas text-rz-muted',
  low: 'bg-rz-canvas text-rz-muted',
};

/** Lista de tickets: quem responde, de quem é a vez e há quanto tempo. */
export const SupportTicketList: React.FC<SupportTicketListProps> = ({
  tickets,
  activityOf,
  selectedId,
  onSelect,
  departmentName,
  people,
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
        const assigneeName = people.nameOf(ticket.assignee_user_id);
        const done = isDone(ticket.status);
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
              <AssigneeAvatar
                name={ticket.assignee_user_id ? (assigneeName ?? '·') : null}
                photo={people.photoOf(ticket.assignee_user_id)}
                className="mt-0.5"
                decorative
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <p
                    className={cn(
                      'line-clamp-1 flex-1 text-[14px]',
                      activity.awaiting ? 'font-bold' : 'font-semibold'
                    )}
                  >
                    {ticket.subject}
                  </p>
                  <time className="shrink-0 text-[11.5px] text-rz-muted">
                    {formatDistanceToNowStrict(new Date(activity.lastActivityAt), {
                      locale: pt,
                      addSuffix: false,
                    })}
                  </time>
                </div>
                <p className="mt-0.5 truncate text-[12.5px] text-rz-muted">
                  {ticket.employees?.name}
                  {dept ? ` · ${dept}` : ''}
                </p>
                {/* Um só estado por linha, em texto: de quem é a vez e há quanto tempo. */}
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]">
                  {done ? (
                    <span className="font-semibold text-emerald-700">
                      {statusLabel(ticket.status)}
                    </span>
                  ) : (
                    <>
                      {ticket.assignee_user_id ? (
                        <span className="font-semibold text-rz-ink">
                          {assigneeName ? `${shortName(assigneeName)} responde` : 'Atribuído'}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Sem responsável
                        </span>
                      )}
                      {ticket.assignee_user_id && activity.waitingOn === 'employee' && (
                        <span className="text-rz-muted">
                          <span aria-hidden="true">· </span>À espera do colaborador
                        </span>
                      )}
                      {activity.waitingOn === 'support' && activity.waitingDays > 0 && (
                        <span
                          className={cn(
                            'font-semibold',
                            activity.waitingDays >= 7 ? 'text-red-700' : 'text-orange-700'
                          )}
                        >
                          <span aria-hidden="true">· </span>há {activity.waitingDays}{' '}
                          {activity.waitingDays === 1 ? 'dia' : 'dias'}
                        </span>
                      )}
                    </>
                  )}
                  {!done && (ticket.priority === 'urgent' || ticket.priority === 'high') && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-bold',
                        PRIORITY_CHIP[ticket.priority]
                      )}
                    >
                      {PRIORITY_LABELS[ticket.priority] ?? ticket.priority}
                    </span>
                  )}
                </p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
};
