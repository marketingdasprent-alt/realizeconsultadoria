import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export interface EmployeeAdminState {
  isAdmin: boolean;
  groupIds: string[];
}

/**
 * Acesso de administrador dado à parte da função (papel admin e grupos da conta). Desde as
 * permissões por função (docs/permissoes-por-funcao.md) a ficha só o mostra, para se saber quem
 * ainda o tem até os grupos serem desligados.
 */
export const employeeAdminService = {
  state: async (userId: string): Promise<EmployeeAdminState> => {
    const [role, members] = await Promise.all([
      supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'admin')
        .maybeSingle(),
      supabase.from('admin_group_members').select('group_id').eq('user_id', userId),
    ]);
    if (role.error) throw role.error;
    if (members.error) throw members.error;
    return {
      isAdmin: !!role.data,
      groupIds: (members.data ?? []).map(row => row.group_id),
    };
  },
};

// rz_list_super_admins ainda não está nos tipos gerados.
const untyped = supabase as unknown as SupabaseClient;

/** Contas que são Super Admin (platform_admins ativos): acesso total a todas as empresas. */
export const superAdminIds = async (): Promise<Set<string>> => {
  const { data, error } = await untyped.rpc('rz_list_super_admins');
  if (error) throw error;
  return new Set(((data ?? []) as { user_id: string }[]).map(row => row.user_id));
};
