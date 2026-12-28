import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export interface Notice {
  id: string;
  title: string;
  message: string;
  company_id: string | null;
  is_active: boolean | null;
  created_at: string | null;
}

export interface NoticeInput {
  title: string;
  message: string;
  company_id: string | null;
}

// rz_admin_company_ids ainda não está nos tipos gerados.
const untyped = supabase as unknown as SupabaseClient;

export const noticeService = {
  async load(): Promise<Notice[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, message, company_id, is_active, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  /** Nomes das empresas (para as linhas) e as que quem está a ver administra (para escolher). */
  async companies(): Promise<{ all: { id: string; name: string }[]; mine: string[] }> {
    const [companies, mine] = await Promise.all([
      supabase.from('companies').select('id, name').order('name'),
      untyped.rpc('rz_admin_company_ids'),
    ]);
    if (companies.error) throw companies.error;
    if (mine.error) throw mine.error;
    return {
      all: companies.data ?? [],
      mine: Array.isArray(mine.data) ? (mine.data as string[]) : [],
    };
  },

  async create(input: NoticeInput, userId: string) {
    const { error } = await supabase.from('notifications').insert({ ...input, created_by: userId });
    if (error) throw error;
  },
  async update(id: string, values: Partial<NoticeInput & { is_active: boolean }>) {
    const { error } = await supabase.from('notifications').update(values).eq('id', id);
    if (error) throw error;
  },
  async remove(id: string) {
    const { error } = await supabase.from('notifications').delete().eq('id', id);
    if (error) throw error;
  },
};
