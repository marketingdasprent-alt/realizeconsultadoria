import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { identityIds } from '@/lib/identityIds';
import { openLiveChannel } from '@/lib/liveChannel';
import { TICKET_NOTICES_KEY } from '@/modules/support/lib/ticketNotices';
import { supportAdminService } from '../services/supportAdminService';

export const SUPPORT_KEYS = {
  marks: ['admin', 'support', 'reply-marks'] as const,
  replies: (ticketId: string) => ['admin', 'support', 'replies', ticketId] as const,
  attachments: (ticketId: string) => ['admin', 'support', 'attachments', ticketId] as const,
  events: (ticketId: string) => ['admin', 'support', 'events', ticketId] as const,
  assignees: (ticketId: string) => ['admin', 'support', 'assignees', ticketId] as const,
  note: (ticketId: string) => ['admin', 'support', 'note', ticketId] as const,
};

/** Quem falou por último em cada ticket (lista: "à espera de resposta"). */
export const useReplyMarks = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: SUPPORT_KEYS.marks,
    queryFn: async () => {
      const { data, error } = await supportAdminService.replyMarks();
      if (error) throw error;
      return data;
    },
  }).data ?? [];

/** A pessoa com sessão iniciada (para "Meus" e "Responder como …"). */
export const useCurrentUserId = (): string | null =>
  useQuery({
    queryKey: ['admin', 'support', 'me'],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.user.id ?? null;
    },
    staleTime: Infinity,
  }).data ?? null;

const EMPTY_IDS: string[] = [];

/**
 * Todos os ids de quem tem a sessão (contas unificadas: conta de admin + de colaborador).
 * "Meus" conta os tickets atribuídos a qualquer um deles, como a base de dados decide.
 */
export const useMyIdentityIds = (enabled = true) => {
  const { data, isLoading, refetch } = useQuery({
    enabled,
    queryKey: ['admin', 'support', 'me-ids'],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      return uid ? await identityIds(uid) : EMPTY_IDS;
    },
    staleTime: Infinity,
  });
  return { myIds: data ?? EMPTY_IDS, isLoading, refetch };
};

/** Quem pode ficar com o ticket, com a carga de cada um (só carrega quando o menu abre). */
export const useTicketAssignees = (ticketId: string, enabled: boolean) =>
  useQuery({
    queryKey: SUPPORT_KEYS.assignees(ticketId),
    queryFn: async () => {
      const { data, error } = await supportAdminService.assignees(ticketId);
      if (error) throw error;
      return data;
    },
    enabled,
    staleTime: 0,
  });

/** Conversa e anexos do ticket aberto. */
export const useTicketDetail = (ticketId: string | null) => {
  const replies = useQuery({
    queryKey: SUPPORT_KEYS.replies(ticketId ?? ''),
    queryFn: async () => {
      const { data, error } = await supportAdminService.listReplies(ticketId!);
      if (error) throw error;
      return data;
    },
    enabled: !!ticketId,
  });
  const attachments = useQuery({
    queryKey: SUPPORT_KEYS.attachments(ticketId ?? ''),
    queryFn: async () => {
      const { data, error } = await supportAdminService.listAttachments(ticketId!);
      if (error) throw error;
      return data;
    },
    enabled: !!ticketId,
  });
  const events = useQuery({
    queryKey: SUPPORT_KEYS.events(ticketId ?? ''),
    queryFn: async () => {
      const { data, error } = await supportAdminService.listEvents(ticketId!);
      if (error) throw error;
      return data;
    },
    enabled: !!ticketId,
  });
  return {
    replies: replies.data ?? [],
    attachments: attachments.data ?? [],
    events: events.data ?? [],
    isLoading: replies.isLoading,
  };
};

/**
 * Tempo real: ticket novo, mudança de estado ou resposta (de qualquer lado) atualiza a lista
 * e a conversa aberta, sem recarregar.
 */
export const useSupportRealtime = (onTicketsChange: () => void) => {
  const qc = useQueryClient();
  useEffect(
    () =>
      openLiveChannel({
        name: 'admin-support',
        listen: channel =>
          channel
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'support_tickets' },
              payload => {
                onTicketsChange();
                // Mudou de responsável: a linha "atribuído a …" e a lista de quem pode ficar com ele.
                const ticketId =
                  (payload.new as { id?: string } | null)?.id ??
                  (payload.old as { id?: string } | null)?.id;
                if (ticketId) {
                  void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.events(ticketId) });
                  void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.assignees(ticketId) });
                }
              }
            )
            .on(
              'postgres_changes',
              { event: 'INSERT', schema: 'public', table: 'support_ticket_replies' },
              payload => {
                const ticketId = (payload.new as { ticket_id?: string }).ticket_id;
                void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.marks });
                if (ticketId)
                  void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.replies(ticketId) });
                // A marca de resposta por ler nasce na mesma altura.
                void qc.invalidateQueries({ queryKey: TICKET_NOTICES_KEY });
              }
            )
            .on(
              'postgres_changes',
              { event: 'INSERT', schema: 'public', table: 'support_ticket_attachments' },
              payload => {
                const ticketId = (payload.new as { ticket_id?: string }).ticket_id;
                if (ticketId)
                  void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.attachments(ticketId) });
              }
            ),
        // Tickets e respostas que chegaram com a ligação em baixo ou o ecrã bloqueado.
        onResync: () => {
          onTicketsChange();
          void qc.invalidateQueries({ queryKey: SUPPORT_KEYS.marks });
          void qc.invalidateQueries({ queryKey: ['admin', 'support', 'replies'] });
          void qc.invalidateQueries({ queryKey: ['admin', 'support', 'attachments'] });
          void qc.invalidateQueries({ queryKey: ['admin', 'support', 'events'] });
          void qc.invalidateQueries({ queryKey: ['admin', 'support', 'assignees'] });
          void qc.invalidateQueries({ queryKey: TICKET_NOTICES_KEY });
        },
      }),
    [qc, onTicketsChange]
  );
};
