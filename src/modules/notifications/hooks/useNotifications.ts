// Centro de notificações (briefing §18): notificações da BD em tempo real, mais os
// contadores de mensagens por ler e de comunicados por confirmar.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { openLiveChannel } from '@/lib/liveChannel';
import { useOptionalMessenger } from '@/modules/messenger/context/useMessengerApi';
import { useNotices } from '@/modules/social/hooks/useNotices';
import { announceTicketNotice, refreshTickets } from '@/modules/support/lib/announceTicketNotice';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { DEMO_NOTIFICATIONS } from '../lib/demoData';
import { notificationService, type NotificationRow } from '../services/notificationService';

const KEY = ['notifications'] as const;

export const useNotifications = () => {
  const { isPreview, user, basePath } = useWorkspace();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const messenger = useOptionalMessenger();
  const { unread: noticesUnread } = useNotices();
  const [demo, setDemo] = useState<NotificationRow[]>(DEMO_NOTIFICATIONS);

  const live = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data, error } = await notificationService.list();
      if (error) throw error;
      return data;
    },
    enabled: !isPreview,
    // Lidas noutro separador ou no telemóvel: ao voltar a esta janela o contador acerta.
    refetchOnWindowFocus: true,
  });

  // Os caminhos gravados na BD são da app real (/colaborador/…).
  const open = (item: { link: string | null }) => {
    if (item.link) navigate(item.link.replace(/^\/colaborador/, basePath));
  };
  const openRef = useRef(open);
  openRef.current = open;

  // Notificação nova: atualiza a lista e mostra um aviso discreto.
  useEffect(() => {
    if (isPreview || !user.userId) return;
    const filter = `user_id=eq.${user.userId}`;
    let readTimer: ReturnType<typeof setTimeout> | undefined;
    const close = openLiveChannel({
      name: `notifications-${user.userId}`,
      listen: channel =>
        channel
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'user_notifications', filter },
            payload => {
              const row = payload.new as NotificationRow;
              qc.invalidateQueries({ queryKey: KEY });
              if (row.kind === 'ticket')
                return void announceTicketNotice(qc, row, notice => openRef.current(notice));
              // Email novo: a lista do Webmail e os "por ler" atualizam-se já (sem sair e entrar).
              if (row.kind === 'mail') qc.invalidateQueries({ queryKey: ['mail'] });
              toast({ title: row.title });
            }
          )
          // Marcadas como lidas noutro sítio: atualiza o contador (sem aviso).
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'user_notifications', filter },
            // Vem um evento por aviso: «marcar todas» conta como um só pedido.
            () => {
              clearTimeout(readTimer);
              readTimer = setTimeout(() => void qc.invalidateQueries({ queryKey: KEY }), 300);
            }
          ),
      // Avisos que chegaram com a ligação em baixo ou o ecrã bloqueado: sem pop-up, mas o sino e
      // as listas de tickets ficam certos. O Webmail não entra: já se atualiza sozinho, e pedir
      // tudo de novo a cada regresso ao separador pesava nas contas de email lentas.
      onResync: () => {
        qc.invalidateQueries({ queryKey: KEY });
        refreshTickets(qc);
      },
    });
    return () => {
      clearTimeout(readTimer);
      close();
    };
  }, [isPreview, user.userId, qc]);

  const items = useMemo(() => (isPreview ? demo : (live.data ?? [])), [isPreview, demo, live.data]);
  const unread = items.filter(item => !item.read_at).length;

  const markRead = useCallback(
    async (ids: string[]) => {
      if (isPreview) {
        const at = new Date().toISOString();
        return setDemo(list => list.map(n => (ids.includes(n.id) ? { ...n, read_at: at } : n)));
      }
      // Lidas na hora; o servidor confirma em fundo.
      const at = new Date().toISOString();
      // A lista do sino e a dos tickets por ler (['notifications', 'tickets']).
      qc.setQueriesData<NotificationRow[]>({ queryKey: KEY }, list =>
        list?.map(n => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? at } : n))
      );
      const { error } = await notificationService.markRead(ids);
      if (error) void qc.invalidateQueries({ queryKey: KEY });
    },
    [isPreview, qc]
  );

  return {
    items,
    unread,
    messagesUnread: messenger?.unreadTotal ?? 0,
    noticesUnread,
    /** Total do sino: notificações + comunicados por confirmar (as mensagens têm contador próprio). */
    badge: unread + noticesUnread,
    markRead,
    open,
    markAllRead: () => markRead(items.filter(item => !item.read_at).map(item => item.id)),
  };
};
