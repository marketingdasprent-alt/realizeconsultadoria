import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronDown, Loader2, Printer, UserRoundCog } from 'lucide-react';
import type { SupportTicket } from '@/hooks/useAdminTickets';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/lib/constants';
import { useSupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { useTicketFiles } from '@/modules/support/hooks/useTicketFiles';
import { DropOverlay } from '@/modules/workspace/components/DropOverlay';
import { useFileDrop } from '@/modules/workspace/hooks/useFileDrop';
import { useTicketDetail } from '../../hooks/useSupportConversation';
import { PRIORITY_LABELS, isDone, ticketActivity } from '../../lib/supportTickets';
import { AssigneeAvatar } from './AssigneeAvatar';
import { TicketConversation } from './TicketConversation';
import { TicketAssigneeMenu } from './TicketAssigneeMenu';
import { TicketInternalNote } from './TicketInternalNote';
import { TicketStatusMenu } from './TicketStatusMenu';

interface SupportTicketDetailProps {
  ticket: SupportTicket;
  departmentName: string | null;
  onBack: () => void;
  onStatus: (status: string) => void;
  onReply: (message: string, files: File[]) => Promise<boolean>;
  onPrint: (replies: { sender_role: string; message: string; created_at: string }[]) => void;
  /** Passar o ticket a outra pessoa (null = sem responsável). */
  onAssign: (userId: string | null) => void;
  /** Quem tem a sessão iniciada ("Responder como …"). */
  meId: string | null;
  busy: boolean;
  /** Pedido próprio de um departamento que a pessoa não trata: só leitura, sem controlos de equipa. */
  readOnly?: boolean;
}

/** Ticket aberto: quem pediu, estado, conversa (com anexos) e nota interna. */
export const SupportTicketDetail: React.FC<SupportTicketDetailProps> = ({
  ticket,
  departmentName,
  onBack,
  onStatus,
  onReply,
  onPrint,
  onAssign,
  meId,
  busy,
  readOnly = false,
}) => {
  const { replies, attachments, events, isLoading } = useTicketDetail(ticket.id);
  const assigneeId = ticket.assignee_user_id ?? null;
  const personIds = useMemo(
    () => [
      assigneeId,
      meId,
      ...replies.map(reply => reply.user_id),
      ...attachments.map(file => file.uploaded_by),
      ...events.flatMap(event => [event.actor_id, event.to_user]),
    ],
    [assigneeId, meId, replies, attachments, events]
  );
  const people = useSupportPeople(personIds);
  const assigneeName = people.nameOf(assigneeId);
  const done = isDone(ticket.status);
  // Sem as respostas carregadas não se sabe de quem se espera: não mostra um palpite.
  const waitingOn = isLoading ? null : ticketActivity(ticket, replies).waitingOn;
  const files = useTicketFiles();
  const { isDragging, dropProps } = useFileDrop(files.add);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" {...dropProps}>
      <DropOverlay visible={isDragging} label="Largue para anexar à resposta" />
      <header className="flex flex-wrap items-start gap-3 border-b border-rz-line px-5 py-4">
        <button
          type="button"
          onClick={onBack}
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-rz-canvas lg:hidden"
          aria-label="Voltar à lista"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-[16rem] flex-1">
          <h2 className="text-[18px] font-bold leading-tight">{ticket.subject}</h2>
          <p className="mt-1 text-[12.5px] text-rz-muted">
            {ticket.employees?.name} · {ticket.employees?.email}
            <br />
            {ticket.companies?.name}
            {departmentName ? ` · ${departmentName}` : ''} ·{' '}
            {format(new Date(ticket.created_at), "d MMM yyyy 'às' HH:mm", { locale: pt })} ·
            Prioridade {PRIORITY_LABELS[ticket.priority]?.toLowerCase() ?? ticket.priority}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!readOnly && <TicketStatusMenu status={ticket.status} onChange={onStatus} busy={busy} />}
          <button
            type="button"
            onClick={() => onPrint(replies)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-rz-muted ring-1 ring-rz-line hover:bg-rz-canvas hover:text-rz-ink"
            aria-label="Imprimir"
            title="Imprimir"
          >
            <Printer className="h-4 w-4" />
          </button>
        </div>
        {readOnly && (
          <div className="flex basis-full flex-wrap items-center gap-3 rounded-2xl bg-rz-canvas px-4 py-3 text-[13px]">
            <p className="min-w-0 flex-1 text-rz-muted">
              Pedido seu que não trata aqui (outro departamento ou outra empresa). Aqui só pode ler;
              para responder, abra a sua página de pedidos.
            </p>
            <Link
              to={`${ROUTES.EMPLOYEE.TICKETS}?t=${ticket.id}`}
              state={{ ownPage: true }}
              className="inline-flex h-9 items-center rounded-full px-3.5 font-bold text-rz-primary ring-1 ring-rz-primary/30 hover:bg-rz-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rz-primary"
            >
              Abrir para responder
            </Link>
          </div>
        )}
        <div className={cn('flex basis-full flex-wrap items-center gap-2', readOnly && 'hidden')}>
          <TicketAssigneeMenu
            ticketId={ticket.id}
            assigneeId={assigneeId}
            onAssign={onAssign}
            busy={busy}
          >
            <button
              type="button"
              aria-label={`Responsável: ${assigneeName ?? 'ninguém'}`}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-rz-canvas pl-1.5 pr-3 text-[13px] font-semibold ring-1 ring-rz-line hover:ring-rz-primary/40 disabled:opacity-60"
            >
              <AssigneeAvatar
                name={assigneeId ? (assigneeName ?? '·') : null}
                photo={people.photoOf(assigneeId)}
                size="xs"
              />
              <span className="text-rz-muted">Responsável</span>
              <span>{assigneeId ? (assigneeName ?? '…') : 'Sem responsável'}</span>
              <ChevronDown className="h-3.5 w-3.5 text-rz-muted" />
            </button>
          </TicketAssigneeMenu>
          <TicketAssigneeMenu
            ticketId={ticket.id}
            assigneeId={assigneeId}
            onAssign={onAssign}
            busy={busy}
          >
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold text-rz-primary ring-1 ring-rz-primary/30 hover:bg-rz-primary-soft disabled:opacity-60"
            >
              <UserRoundCog className="h-4 w-4" />
              Passar a…
            </button>
          </TicketAssigneeMenu>
          {!done && waitingOn && (
            <span className="ml-auto rounded-full bg-amber-50 px-3 py-1.5 text-[12.5px] font-bold text-amber-800 ring-1 ring-amber-200">
              {waitingOn === 'employee'
                ? 'À espera do colaborador'
                : assigneeId
                  ? `À espera de ${assigneeName ?? 'resposta'}`
                  : 'À espera de resposta'}
            </span>
          )}
        </div>
      </header>

      <div className="rz-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {isLoading ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-rz-primary" />
        ) : (
          <TicketConversation
            employeeName={ticket.employees?.name ?? 'Colaborador'}
            firstMessage={{ text: ticket.message, at: ticket.created_at }}
            legacyNote={ticket.admin_notes}
            replies={replies}
            attachments={attachments}
            events={events}
            people={people}
            asName={people.nameOf(meId)}
            files={files}
            onReply={onReply}
            readOnly={readOnly}
          />
        )}

        {!readOnly && <TicketInternalNote ticketId={ticket.id} />}
      </div>
    </div>
  );
};
