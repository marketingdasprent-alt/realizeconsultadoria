// O que há de novo em cada ticket: alimenta o número na linha do ticket, nos separadores e no menu.
import { useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMyIdentityIds, useReplyMarks } from '@/modules/admin/hooks/useSupportConversation';
import { ticketActivity, type ReplyMark } from '@/modules/admin/lib/supportTickets';
import {
  notificationService,
  type NotificationRow,
} from '@/modules/notifications/services/notificationService';
import { WorkspaceContext } from '@/modules/workspace/context/workspaceContext';
import type { SupportTicket } from '../lib/supportTicket';
import {
  keepActionable,
  noticeTicketId,
  TICKET_NOTICES_KEY,
  totalUnread,
  unreadByTicket,
  type UnreadByTicket,
} from '../lib/ticketNotices';
import { useDeskTickets } from './useSupportDesk';

const NONE: NotificationRow[] = [];

/** Os avisos de tickets por ler e a forma de os dar como lidos. */
const useUnreadNotices = () => {
  const isPreview = useContext(WorkspaceContext)?.isPreview ?? false;
  const qc = useQueryClient();
  const { data = NONE } = useQuery({
    queryKey: TICKET_NOTICES_KEY,
    queryFn: async () => {
      const { data: rows, error } = await notificationService.listUnreadTickets();
      if (error) throw error;
      return rows;
    },
    enabled: !isPreview,
    refetchOnWindowFocus: true,
  });

  const markRead = useCallback(
    async (ids: string[]) => {
      // Lidas na hora, aqui e no sino; o servidor confirma em fundo.
      const at = new Date().toISOString();
      qc.setQueriesData<NotificationRow[]>({ queryKey: ['notifications'] }, list =>
        list?.map(n => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? at } : n))
      );
      const { error } = await notificationService.markRead(ids);
      if (error) void qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    [qc]
  );

  const unread = useMemo(() => data.filter(n => !n.read_at), [data]);
  return { unread, markRead };
};

/** Abrir o ticket (com a app à frente) dá os avisos dele como lidos, também os que chegam a seguir. */
export const useReadOnOpen = (ticketId: string | null) => {
  const { unread, markRead } = useUnreadNotices();
  // Cada aviso só se tenta uma vez por abertura: com a BD a recusar, volta a aparecer por ler e
  // não se insiste sem parar.
  const tried = useRef<{ ticketId: string | null; ids: Set<string> }>({ ticketId, ids: new Set() });
  useEffect(() => {
    if (tried.current.ticketId !== ticketId) tried.current = { ticketId, ids: new Set() };
    if (!ticketId) return;
    const ids = unread.filter(n => noticeTicketId(n.link) === ticketId).map(n => n.id);
    const read = () => {
      if (document.visibilityState !== 'visible') return;
      const fresh = ids.filter(id => !tried.current.ids.has(id));
      if (!fresh.length) return;
      fresh.forEach(id => tried.current.ids.add(id));
      void markRead(fresh);
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [unread, ticketId, markRead]);
};

/** Novidades por ticket: `desk` na fila do departamento, `own` nos pedidos da própria pessoa. */
export const useTicketUnread = (): {
  desk: UnreadByTicket;
  own: UnreadByTicket;
  deskTotal: number;
  ownTotal: number;
} => {
  const { unread } = useUnreadNotices();
  const deskAll = useMemo(() => unreadByTicket(unread, 'desk'), [unread]);
  // Só quem atende tickets recebe estes avisos: os outros não pedem a fila à BD.
  const isAgent = deskAll.size > 0;
  const { tickets } = useDeskTickets(isAgent);
  const marks = useReplyMarks(isAgent);
  const { myIds } = useMyIdentityIds(isAgent);

  const desk = useMemo(() => {
    if (!isAgent) return deskAll;
    const byTicket = new Map<string, ReplyMark[]>();
    for (const mark of marks)
      byTicket.set(mark.ticket_id, [...(byTicket.get(mark.ticket_id) ?? []), mark]);
    return keepActionable(
      deskAll,
      tickets,
      myIds,
      (ticket: SupportTicket) => ticketActivity(ticket, byTicket.get(ticket.id) ?? []).awaiting
    );
  }, [isAgent, deskAll, tickets, marks, myIds]);
  const own = useMemo(() => unreadByTicket(unread, 'own'), [unread]);

  return { desk, own, deskTotal: totalUnread(desk), ownTotal: totalUnread(own) };
};
