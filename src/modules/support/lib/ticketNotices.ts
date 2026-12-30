// Avisos de tickets (user_notifications, kind 'ticket'): de que ticket são e o que dizem.
import type { SupportTicket } from './supportTicket';

/** Dentro de ['notifications']: quem atualiza o sino atualiza também as marcas dos tickets. */
export const TICKET_NOTICES_KEY = ['notifications', 'tickets'] as const;

/** O que a BD grava em cada aviso (só o necessário aqui). */
export interface TicketNotice {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  actor_id: string | null;
  read_at: string | null;
}

/** 'desk': para quem responde pelo departamento; 'own': para quem fez o pedido. */
export type NoticeSide = 'desk' | 'own';

const parseLink = (link: string | null): URL | null => {
  if (!link) return null;
  try {
    return new URL(link, 'https://app.local');
  } catch {
    return null;
  }
};

/** O ticket de um aviso (?t= na app, ?suporte= na Realize Mail). */
export const noticeTicketId = (link: string | null): string | null => {
  const params = parseLink(link)?.searchParams;
  return params?.get('t') ?? params?.get('suporte') ?? null;
};

export const noticeSide = (link: string | null): NoticeSide =>
  /\/suporte(-equipa)?$/.test(parseLink(link)?.pathname ?? '') ? 'desk' : 'own';

export type UnreadByTicket = ReadonlyMap<string, number>;

/** Quantos avisos por ler tem cada ticket, de um dos lados. */
export const unreadByTicket = (
  notices: readonly TicketNotice[],
  side: NoticeSide
): UnreadByTicket => {
  const counts = new Map<string, number>();
  for (const notice of notices) {
    const ticketId = noticeTicketId(notice.link);
    if (notice.read_at || !ticketId || noticeSide(notice.link) !== side) continue;
    counts.set(ticketId, (counts.get(ticketId) ?? 0) + 1);
  }
  return counts;
};

/**
 * Na fila só conta o que ainda pede resposta e me cabe a mim: um ticket que um colega já respondeu
 * (ou já tem) não fica marcado, mesmo que eu nunca tenha aberto o aviso.
 */
export const keepActionable = <T extends Pick<SupportTicket, 'id' | 'assignee_user_id'>>(
  counts: UnreadByTicket,
  tickets: readonly T[],
  myIds: readonly string[],
  isAwaiting: (ticket: T) => boolean
): UnreadByTicket =>
  new Map(
    tickets
      .filter(
        ticket =>
          counts.has(ticket.id) &&
          (!ticket.assignee_user_id || myIds.includes(ticket.assignee_user_id)) &&
          isAwaiting(ticket)
      )
      .map(ticket => [ticket.id, counts.get(ticket.id) ?? 0])
  );

export const totalUnread = (counts: UnreadByTicket): number =>
  [...counts.values()].reduce((sum, count) => sum + count, 0);

/** Título do pop-up: quem fez o quê. Sem o nome, fica o título que a BD escreveu. */
export const noticeHeadline = (title: string, who: string | null): string => {
  if (!who) return title;
  switch (title) {
    case 'Novo ticket de suporte':
      return `${who} abriu um ticket`;
    case 'Nova resposta num ticket':
      return `${who} respondeu ao ticket`;
    case 'Nova resposta do suporte':
      return `${who} respondeu ao seu pedido`;
    default:
      return title;
  }
};

/** O ticket já está aberto à frente da pessoa: a resposta aparece na conversa, sem pop-up. */
export const isTicketOnScreen = (ticketId: string | null): boolean => {
  if (!ticketId || document.visibilityState !== 'visible') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('t') === ticketId;
};
