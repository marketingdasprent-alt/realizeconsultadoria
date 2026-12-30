// Aviso de ticket que chega com a app aberta: atualiza os ecrãs e mostra um pop-up que diz quem,
// em que ticket, e leva lá.
import React from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { ToastAction } from '@/components/ui/toast';
import { toast } from '@/hooks/use-toast';
import { sessionEpoch } from '@/lib/session-memory';
import { SUPPORT_KEYS } from '@/modules/admin/hooks/useSupportConversation';
import { UserAvatar } from '@/modules/workspace/components/UserAvatar';
import { avatarUrl } from '@/modules/workspace/lib/avatars';
import { TICKETS_KEY } from '../hooks/useMyTickets';
import { DESK_TICKETS_KEY, fetchDeskTickets } from '../hooks/useSupportDesk';
import { supportService } from '../services/supportService';
import {
  isTicketOnScreen,
  noticeHeadline,
  noticeSide,
  noticeTicketId,
  type TicketNotice,
} from './ticketNotices';

/** Tempo para ler e clicar; a contagem para enquanto a pessoa está noutra janela. */
const TOAST_MS = 12_000;

/** Listas e conversas de tickets: vai buscar de novo o que está no ecrã, o resto ao abrir. */
export const refreshTickets = (qc: QueryClient): void => {
  for (const queryKey of [
    DESK_TICKETS_KEY,
    TICKETS_KEY,
    ['support', 'replies'],
    SUPPORT_KEYS.marks,
    ['admin', 'support', 'replies'],
  ])
    void qc.invalidateQueries({ queryKey });
};

interface Author {
  name: string | null;
  photo: string | null;
}

/** Quem escreveu. Se não se conseguir saber, o aviso sai na mesma, sem o nome. */
const authorOf = async (qc: QueryClient, notice: TicketNotice): Promise<Author> => {
  const person = async () =>
    notice.actor_id ? (await supportService.people([notice.actor_id])).data[0] : undefined;
  // Quem pediu pode não ter conta na app (Realize Mail): o nome vem no próprio ticket.
  const requester = async () => {
    if (noticeSide(notice.link) !== 'desk') return null;
    const tickets = await qc.fetchQuery({ queryKey: DESK_TICKETS_KEY, queryFn: fetchDeskTickets });
    const ticket = tickets.find(t => t.id === noticeTicketId(notice.link));
    return ticket?.employees?.name ?? ticket?.requester_name ?? null;
  };
  const known = await person().catch(() => undefined);
  const name = known?.name ?? (await requester().catch(() => null));
  return { name, photo: avatarUrl(known?.avatar_path) };
};

export const announceTicketNotice = async (
  qc: QueryClient,
  notice: TicketNotice,
  open: (notice: TicketNotice) => void
): Promise<void> => {
  refreshTickets(qc);
  const ticketId = noticeTicketId(notice.link);
  if (isTicketOnScreen(ticketId)) return;
  const epoch = sessionEpoch();
  const { name, photo } = await authorOf(qc, notice);
  // A sessão acabou ou mudou de conta entretanto: o aviso já não é para quem está no ecrã.
  if (epoch !== sessionEpoch()) return;
  // Pode ter aberto o ticket enquanto se procurava o nome.
  if (isTicketOnScreen(ticketId)) return;
  const headline = noticeHeadline(notice.title, name);
  const { dismiss } = toast({
    duration: TOAST_MS,
    className: 'rounded-[22px] border-rz-line p-4 pr-9 shadow-rz-pop',
    description: (
      <span className="flex items-center gap-3">
        {name && headline !== notice.title && <UserAvatar name={name} src={photo} />}
        <span className="min-w-0">
          <span className="block text-[14px] font-bold leading-snug">{headline}</span>
          {notice.body && (
            <span className="mt-0.5 line-clamp-2 text-[13px] font-normal leading-snug text-rz-muted">
              {notice.body}
            </span>
          )}
        </span>
      </span>
    ),
    action: ticketId ? (
      <ToastAction
        altText="Abrir o ticket nos Tickets"
        className="h-9 rounded-full border-0 bg-rz-primary px-4 text-[13px] font-bold text-white hover:bg-rz-primary/90"
        onClick={() => {
          dismiss();
          open(notice);
        }}
      >
        Abrir
      </ToastAction>
    ) : undefined,
  });
};
