import { supabase } from '@/integrations/supabase/client';

export interface AdminGroupOption {
  id: string;
  name: string;
  description: string | null;
  isSuperAdmin: boolean;
}

export interface EmployeeAdminState {
  isAdmin: boolean;
  groupIds: string[];
}

/** Ficha → acesso de administrador na própria conta do colaborador (docs/admin-na-ficha.md). */
export const employeeAdminService = {
  /** Grupos de acesso ativos, para escolher. */
  groups: async (): Promise<AdminGroupOption[]> => {
    const { data, error } = await supabase
      .from('admin_groups')
      .select('id, name, description, is_super_admin')
      .eq('is_active', true)
      .order('name');
    if (error) throw error;
    return (data ?? []).map(group => ({
      id: group.id,
      name: group.name,
      description: group.description,
      isSuperAdmin: group.is_super_admin,
    }));
  },

  /** Se a conta do colaborador tem o papel admin e em que grupos está. */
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

  /** Dá (com grupos) ou tira (lista vazia) o acesso de administrador. Só o super admin. */
  save: async (employeeId: string, groupIds: string[]): Promise<{ error: unknown }> => {
    const { error } = await supabase.rpc(
      'set_employee_admin' as never,
      {
        _employee_id: employeeId,
        _group_ids: groupIds,
      } as never
    );
    return { error };
  },
};

/**
 * Mensagem para mostrar ao utilizador. As recusas da função vêm já em português, com os códigos
 * 42501 (sem permissão), 22023 (pedido inválido) e 55000 (último administrador da empresa).
 */
const USER_FACING_CODES = new Set(['42501', '22023', '55000']);

export const adminAccessErrorMessage = (error: unknown): string => {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  return code && USER_FACING_CODES.has(code) && message
    ? message
    : 'Não foi possível guardar. Tente outra vez.';
};
