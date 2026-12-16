import React from 'react';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { pt } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { TicketAttachments } from '@/modules/support/components/TicketAttachments';
import type { useTicketFiles } from '@/modules/support/hooks/useTicketFiles';
import type { SupportPeople } from '@/modules/support/hooks/useSupportPeople';
import {
  assignmentText,
  conversationBubbles,
  conversationEntries,
  type TicketEventRow,
} from '../../lib/supportTickets';
import type { TicketAttachmentRow, TicketReplyRow } from '../../services/supportAdminService';
import { AssigneeAvatar } from './AssigneeAvatar';
import { TicketReplyComposer } from './TicketReplyComposer';

interface TicketConversationProps {
  employeeName: string;
  firstMessage: { text: string; at: string };
  /** Nota antiga ("Notas do Admin"), que o colaborador via como resposta. */
  legacyNote: string | null;
  replies: TicketReplyRow[];
  attachments: TicketAttachmentRow[];
  /** Atribuições do ticket (a linha "Ticket atribuído a … por …"). */
  events: TicketEventRow[];
  people: SupportPeople;
  /** Nome de quem está a responder (o utilizador com sessão iniciada). */
  asName: string | null;
  files: ReturnType<typeof useTicketFiles>;
  onReply: (message: string, files: File[]) => Promise<boolean>;
  disabled?: boolean;
  /** Só leitura: sem a caixa de resposta. */
  readOnly?: boolean;
}

/** Conversa com o colaborador: mensagens, anexos e atribuições por ordem, e a caixa para responder. */
export const TicketConversation: React.FC<TicketConversationProps> = ({
  employeeName,
  firstMessage,
  legacyNote,
  replies,
  attachments,
  events,
  people,
  asName,
  files,
  onReply,
  disabled,
  readOnly = false,
}) => {
  const entries = conversationEntries(
    conversationBubbles(firstMessage, legacyNote, replies, attachments),
    events
  );

  return (
    <div className="space-y-3">
      {entries.map(entry => {
        if (entry.kind === 'event') {
          const when = formatDistanceToNowStrict(new Date(entry.event.created_at), {
            locale: pt,
            addSuffix: true,
          });
          return (
            <p key={entry.key} className="py-1 text-center text-[12px] text-rz-muted">
              {assignmentText(entry.event, people.nameOf)} · {when}
            </p>
          );
        }
        const { bubble } = entry;
        const author = bubble.fromEmployee
          ? employeeName
          : (people.nameOf(bubble.byUserId) ?? 'Suporte');
        return (
          <div
            key={bubble.key}
            className={cn(
              'flex items-end gap-2',
              bubble.fromEmployee ? 'justify-start' : 'flex-row-reverse'
            )}
          >
            <AssigneeAvatar
              name={author}
              photo={bubble.fromEmployee ? null : people.photoOf(bubble.byUserId)}
              size="xs"
            />
            <div
              className={cn(
                'max-w-[80%] rounded-[20px] px-4 py-2.5',
                bubble.fromEmployee
                  ? 'rounded-bl-md bg-rz-canvas'
                  : 'rounded-br-md bg-rz-primary text-white'
              )}
            >
              <p
                className={cn(
                  'text-[11.5px] font-semibold',
                  bubble.fromEmployee ? 'text-rz-muted' : 'text-white/80'
                )}
              >
                {author}
                {bubble.at
                  ? ` · ${format(new Date(bubble.at), "d MMM 'às' HH:mm", { locale: pt })}`
                  : ''}
              </p>
              {bubble.text && (
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed">
                  {bubble.text}
                </p>
              )}
              {bubble.files.length > 0 && (
                <div className="mt-2 min-w-[220px] text-rz-ink">
                  <TicketAttachments files={bubble.files} />
                </div>
              )}
            </div>
          </div>
        );
      })}

      {!readOnly && (
        <TicketReplyComposer
          asName={asName}
          employeeName={employeeName}
          files={files}
          onReply={onReply}
          disabled={disabled}
        />
      )}
    </div>
  );
};
