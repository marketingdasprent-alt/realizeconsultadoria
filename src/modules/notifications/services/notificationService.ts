// Notificações do utilizador (user_notifications): criadas pela BD, lidas aqui.
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type NotificationRow = Database['public']['Tables']['user_notifications']['Row'];

export const notificationService = {
  /** As mais recentes (as regras da BD só devolvem as do próprio). */
  list: async (limit = 50) => {
    const { data, error } = await supabase
      .from('user_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    return { data: data ?? [], error };
  },

  /**
   * Avisos de tickets ainda por ler, do último mês (os mais antigos já não são novidade).
   * À parte da lista do sino, que só traz os 50 mais recentes de tudo.
   */
  listUnreadTickets: async () => {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data, error } = await supabase
      .from('user_notifications')
      .select('*')
      .eq('kind', 'ticket')
      .is('read_at', null)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(500);
    return { data: data ?? [], error };
  },

  markRead: async (ids: string[]) => {
    if (ids.length === 0) return { error: null };
    const { error } = await supabase
      .from('user_notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', ids)
      .is('read_at', null);
    return { error };
  },
};
