import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type PrimaveraCompany = Pick<
  Database['public']['Tables']['primavera_companies']['Row'],
  'code' | 'name'
>;

/** Índice que garante um só código PRIMAVERA por entidade patronal. */
export const PRIMAVERA_CODE_UNIQUE_INDEX = 'employees_primavera_company_code_uq';

export const PRIMAVERA_CODE_TAKEN_MESSAGE =
  'Já existe um colaborador com este código nesta empresa PRIMAVERA';

/** Erro de unicidade do código PRIMAVERA (23505 no índice employees_primavera_company_code_uq). */
export const isPrimaveraCodeConflict = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const { code, message, details } = error as {
    code?: unknown;
    message?: unknown;
    details?: unknown;
  };
  const text = `${typeof message === 'string' ? message : ''} ${typeof details === 'string' ? details : ''}`;
  return (
    text.includes(PRIMAVERA_CODE_UNIQUE_INDEX) ||
    (code === '23505' && text.includes('primavera_code'))
  );
};

export const primaveraService = {
  /**
   * Entidades patronais do PRIMAVERA ativas, por nome. A lista é preenchida pelo serviço de
   * integração; aqui só se lê.
   */
  getActiveCompanies: async () => {
    try {
      const { data, error } = await supabase
        .from('primavera_companies')
        .select('code, name')
        .eq('active', true)
        .order('name');
      if (error) throw error;
      return { data: (data ?? []) as PrimaveraCompany[], error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  /**
   * Se outro colaborador já usa este código na mesma entidade patronal (para avisar antes de
   * criar a ficha, em vez de a deixar a meio).
   */
  isCodeTaken: async (company: string, code: string, exceptEmployeeId?: string) => {
    try {
      let query = supabase
        .from('employees')
        .select('id')
        .eq('primavera_company', company)
        .eq('primavera_code', code)
        .limit(1);
      if (exceptEmployeeId) query = query.neq('id', exceptEmployeeId);
      const { data, error } = await query;
      if (error) throw error;
      return { data: (data ?? []).length > 0, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },
};
