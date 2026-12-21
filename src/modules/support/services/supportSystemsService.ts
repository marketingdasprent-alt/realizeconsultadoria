// Sistemas de suporte (WeGest, UseAuto, Realize…): de que sistema é o pedido, por equipa.
// Lança o erro: é o que o React Query espera.
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type SupportSystem = Pick<
  Database['public']['Tables']['support_systems']['Row'],
  'id' | 'name' | 'department_id' | 'is_active' | 'sort_order'
>;

/** Nome repetido na mesma equipa (índice único): a mensagem crua do Postgres não diz nada a ninguém. */
const DUPLICATE = '23505';
const failure = (error: { code?: string } & Error) =>
  error.code === DUPLICATE ? new Error('Já existe um sistema com este nome nesta equipa.') : error;

export const supportSystemsService = {
  /** Todos, também os desativados (os tickets antigos mostram o nome). */
  list: async (): Promise<SupportSystem[]> => {
    const { data, error } = await supabase
      .from('support_systems')
      .select('id, name, department_id, is_active, sort_order')
      .order('sort_order')
      .order('name');
    if (error) throw error;
    return data ?? [];
  },

  /** Novo sistema, no fim da lista da equipa. */
  create: async (input: { name: string; departmentId: string; sortOrder: number }) => {
    const { error } = await supabase.from('support_systems').insert({
      name: input.name.trim(),
      department_id: input.departmentId,
      sort_order: input.sortOrder,
    });
    if (error) throw failure(error);
  },

  update: async (
    id: string,
    changes: Partial<Pick<SupportSystem, 'name' | 'is_active' | 'sort_order' | 'department_id'>>
  ) => {
    const { error } = await supabase.from('support_systems').update(changes).eq('id', id);
    if (error) throw failure(error);
  },

  /** Apaga (os tickets com este sistema ficam sem sistema). */
  remove: async (id: string) => {
    const { error } = await supabase.from('support_systems').delete().eq('id', id);
    if (error) throw error;
  },
};
