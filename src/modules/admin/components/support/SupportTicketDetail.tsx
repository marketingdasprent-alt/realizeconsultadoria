import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { ArrowLeft, Loader2, Printer, UserRoundCog } from 'lucide-react';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';
import { useSupportPeople } from '@/modules/support/hooks/useSupportPeople';
import { useTicketFiles } from '@/modules/support/hooks/useTicketFiles';
import { DropOverlay } from '@/modules/workspace/components/DropOverlay';
import { useFileDrop } from '@/modules/workspace/hooks/useFileDrop';
import { useTicketDetail } from '../../hooks/useSupportConversation';
import { PRIORITY_LABELS, isDone, ticketActivity } from '../../lib/supportTickets';
import { AssigneeAvatar } from './AssigneeAvatar';
import { TicketConversation } from './TicketConversation';
import { TicketAssigneeMenu } from './TicketAssigneeMenu';
import { TicketInfoPopover } from './TicketInfoPopover';
import { TicketInternalNote } from './TicketInternalNote';
import { TicketStatusMenu } from './TicketStatusMenu';
import { PriorityTag, SystemTag } from './TicketTags';

interface SupportTicketDetailProps {
  ticket: SupportTicket;
  departmentName: string | null;
  /** Sistema do ticket (ex.: WeGest), se a equipa tiver sistemas. */
  systemName: string | null;
  /** Cor do sistema (a mesma da lista). */
  systemTint: string;
  onBack: () => void;
  onStatus: (status: string) => void;
  onReply: (message: string, files: File[]) => Promise<boolean>;
  onPrint: (replies: { sender_role: string; message: string; created_at: string }[]) => void;
  /** Passar o ticket a outra pessoa (null = sem responsável). */
  onAssign: (person: { id: string; name: string } | null) => void;
  /** Quem tem a sessão iniciada ("Responder como …"). */
  meId: string | null;
  /** Todas as contas de quem tem a sessão (admin e colaborador da mesma pessoa). */
  myIds: readonly string[];
  busy: boolean;
}

/** Ticket aberto: quem pediu, estado, conversa (com anexos) e nota interna. */
export const SupportTicketDetail: React.FC<SupportTicketDetailProps> = ({
  ticket,
  departmentName,
  systemName,
  systemTint,
  onBack,
  onStatus,
  onReply,
  onPrint,
  onAssign,
  meId,
  myIds,
  busy,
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
  const isMine = !!assigneeId && myIds.includes(assigneeId);
  const done = isDone(ticket.status);
  // Clientes da Realize Mail não têm ficha: o nome vem no próprio ticket.
  const requester = ticket.employees?.name ?? ticket.requester_name ?? 'Colaborador';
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
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {systemName && (
              <SystemTag
                name={systemName}
                tint={systemTint}
                className="px-2.5 py-1 text-[13px] leading-tight"
              />
            )}
            <h2 className="min-w-[9rem] flex-1 text-[18px] font-bold leading-tight">
              {ticket.subject}
            </h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-rz-muted">
            <span>{requester}</span>
            {!done && <PriorityTag priority={ticket.priority} />}
            <TicketInfoPopover
              rows={[
                { label: 'Email', value: ticket.employees?.email ?? ticket.requester_email },
                { label: 'Empresa', value: ticket.companies?.name },
                { label: 'Departamento', value: departmentName },
                { label: 'Sistema', value: systemName },
                {
                  label: 'Pedido em',
                  value: format(new Date(ticket.created_at), "d MMM yyyy 'às' HH:mm", {
                    locale: pt,
                  }),
                },
                {
                  label: 'Prioridade',
                  value: PRIORITY_LABELS[ticket.priority] ?? ticket.priority,
                },
              ]}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <TicketStatusMenu status={ticket.status} onChange={onStatus} busy={busy} />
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
        <div className="flex basis-full flex-wrap items-center gap-2">
          <p className="inline-flex items-center gap-2 pr-1 text-[13px] font-semibold">
            <AssigneeAvatar
              name={assigneeId ? (assigneeName ?? '·') : null}
              photo={people.photoOf(assigneeId)}
              size="xs"
              decorative
            />
            {assigneeId ? (
              <>
                <span className="font-medium text-rz-muted">Responsável</span>
                {isMine ? 'Eu' : (assigneeName ?? '…')}
              </>
            ) : (
              'Sem responsável'
            )}
          </p>
          <TicketAssigneeMenu
            ticketId={ticket.id}
            assigneeId={assigneeId}
            onAssign={onAssign}
            myIds={myIds}
            busy={busy}
          >
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold text-rz-primary ring-1 ring-rz-primary/30 hover:bg-rz-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rz-primary disabled:opacity-60"
            >
              <UserRoundCog className="h-4 w-4" aria-hidden="true" />
              {assigneeId ? 'Passar a um colega' : 'Atribuir'}
            </button>
          </TicketAssigneeMenu>
          {!done && waitingOn && (
            <span className="ml-auto rounded-full bg-amber-50 px-3 py-1.5 text-[12.5px] font-bold text-amber-800 ring-1 ring-amber-200">
              {waitingOn === 'employee'
                ? 'À espera do colaborador'
                : assigneeId
                  ? `À espera de ${isMine ? 'si' : (assigneeName ?? 'resposta')}`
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
            employeeName={requester}
            firstMessage={{ text: ticket.message, at: ticket.created_at }}
            legacyNote={ticket.admin_notes}
            replies={replies}
            attachments={attachments}
            events={events}
            people={people}
            asName={people.nameOf(meId)}
            files={files}
            onReply={onReply}
          />
        )}

        <TicketInternalNote ticketId={ticket.id} />
      </div>
    </div>
  );
};
