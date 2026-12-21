import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { isDesktopApp } from '@/lib/nativeApp';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { MAIL_REFRESH_EVENT } from '@/modules/webmail/lib/pushMessage';
import { isReaderWindow } from '@/modules/webmail/lib/readerWindow';
import {
  pickMailNotices,
  type DesktopNotice,
  type DesktopNoticeBridge,
  type MailNoticeRow,
} from './desktopMailNotices';

/** Se a ligação em tempo real cair (computador a dormir, rede), vai-se ver de minuto a minuto. */
const POLL_MS = 60_000;

const bridge = (): DesktopNoticeBridge | undefined =>
  (window as unknown as { realizeDesktop?: DesktopNoticeBridge }).realizeDesktop;

/**
 * Na app de Windows, cada email novo dá um aviso do Windows com quem enviou e o assunto (em vez
 * de "Tem N emails por ler"). Tocar no aviso traz a janela para a frente com a lista atualizada.
 */
export const DesktopMailNotices = () => {
  const { user } = useWorkspace();
  const qc = useQueryClient();

  useEffect(() => {
    if (!isDesktopApp() || isReaderWindow() || !user.userId) return;
    const userId = user.userId;
    const shown = new Set<string>();
    let since = new Date().toISOString();
    let stopped = false;

    const refreshList = () => {
      void qc.invalidateQueries({ queryKey: ['mail'] });
      window.dispatchEvent(new Event(MAIL_REFRESH_EVENT));
    };

    const show = ({ title, body }: DesktopNotice) => {
      const native = bridge();
      if (native?.notify) return native.notify({ title, body });
      // App sem a ponte (versão antiga): aviso do próprio Chromium, que o Windows também mostra.
      if (typeof Notification === 'undefined' || Notification.permission === 'denied') return;
      const notice = new Notification(title, { body, icon: '/pwa-192x192.png' });
      notice.onclick = () => {
        window.focus();
        refreshList();
      };
    };

    const handle = (rows: MailNoticeRow[]) => {
      if (stopped) return;
      const fresh = pickMailNotices(rows, shown, since);
      if (!fresh.length) return;
      for (const notice of fresh) {
        shown.add(notice.id);
        show(notice);
      }
      since = rows.reduce((max, row) => (row.created_at > max ? row.created_at : max), since);
      refreshList();
    };

    const stopClicks = bridge()?.onNoticeClick?.(refreshList);

    const channel = supabase
      .channel(`desktop-mail-notices-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${userId}`,
        },
        payload => handle([payload.new as MailNoticeRow])
      )
      .subscribe();

    const poll = async () => {
      const { data } = await supabase
        .from('user_notifications')
        .select('id, kind, title, body, created_at')
        .eq('user_id', userId)
        .eq('kind', 'mail')
        .gt('created_at', since)
        .order('created_at', { ascending: true })
        .limit(10);
      if (data) handle(data as MailNoticeRow[]);
    };
    const timer = setInterval(() => void poll(), POLL_MS);

    return () => {
      stopped = true;
      stopClicks?.();
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [user.userId, qc]);

  return null;
};
