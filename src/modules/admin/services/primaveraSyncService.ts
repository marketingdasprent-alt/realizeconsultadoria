import { supabase } from '@/integrations/supabase/client';

/** Só o ambiente de produção aparece aos admins (o de teste é do serviço de integração). */
const AMBIENTE = 'producao';
/** Estados que o RH tem de ver; 'ok' só com o filtro «Mostrar também os que estão certos». */
export const PRIMAVERA_PROBLEM_STATES = ['pendente_rh', 'erro'] as const;

export type PrimaveraSyncState = 'ok' | 'pendente_rh' | 'erro';

export interface PrimaveraSyncItem {
  id: number;
  employeeName: string;
  /** Dia (aaaa-mm-dd); null nas linhas do tipo 'colaborador'. */
  workDate: string | null;
  tipo: string;
  estado: PrimaveraSyncState;
  mensagem: string;
  tratado: boolean;
  tratadoEm: string | null;
}

export interface PrimaveraSyncFilters {
  showTreated: boolean;
  showOk: boolean;
  /** Empresas escolhidas no menu; null = todas as que a conta pode ver. */
  companyIds: string[] | null;
}

interface Row {
  id: number;
  work_date: string | null;
  tipo: string;
  estado: string;
  mensagem: string | null;
  tratado: boolean;
  tratado_em: string | null;
  employees: { name: string | null } | null;
}

const toItem = (row: Row): PrimaveraSyncItem => ({
  id: row.id,
  employeeName: row.employees?.name?.trim() || '—',
  workDate: row.tipo === 'colaborador' ? null : row.work_date,
  tipo: row.tipo,
  estado: row.estado as PrimaveraSyncState,
  mensagem: row.mensagem ?? '',
  tratado: row.tratado,
  tratadoEm: row.tratado_em,
});

export const primaveraSyncService = {
  /**
   * Linhas da integração PRIMAVERA (só produção), por dia. Por omissão só os problemas por
   * tratar; a RLS já limita às empresas de que a conta é admin.
   */
  list: async (
    filters: PrimaveraSyncFilters
  ): Promise<{ data: PrimaveraSyncItem[]; error: Error | null }> => {
    if (filters.companyIds && filters.companyIds.length === 0) return { data: [], error: null };
    let query = supabase
      .from('primavera_sync')
      .select('id, work_date, tipo, estado, mensagem, tratado, tratado_em, employees(name)')
      .eq('ambiente', AMBIENTE)
      .in(
        'estado',
        filters.showOk ? [...PRIMAVERA_PROBLEM_STATES, 'ok'] : [...PRIMAVERA_PROBLEM_STATES]
      );
    if (!filters.showTreated) query = query.eq('tratado', false);
    if (filters.companyIds) query = query.in('company_id', filters.companyIds);
    const { data, error } = await query
      .order('work_date', { ascending: true, nullsFirst: false })
      .order('id', { ascending: true });
    if (error) return { data: [], error: new Error(error.message) };
    return { data: ((data ?? []) as unknown as Row[]).map(toItem), error: null };
  },

  /** Nº de problemas por tratar (o número do menu). */
  countPending: async (
    companyIds: string[] | null
  ): Promise<{ data: number; error: Error | null }> => {
    if (companyIds && companyIds.length === 0) return { data: 0, error: null };
    let query = supabase
      .from('primavera_sync')
      .select('id', { count: 'exact', head: true })
      .eq('ambiente', AMBIENTE)
      .in('estado', [...PRIMAVERA_PROBLEM_STATES])
      .eq('tratado', false);
    if (companyIds) query = query.in('company_id', companyIds);
    const { count, error } = await query;
    if (error) return { data: 0, error: new Error(error.message) };
    return { data: count ?? 0, error: null };
  },

  /**
   * Marca como tratado: só estas 3 colunas (a base só deixa o admin mudar estas). Se o problema
   * mudar, o serviço de integração volta a pôr tratado = false.
   */
  markTreated: async (id: number): Promise<{ error: Error | null }> => {
    const { data: auth } = await supabase.auth.getSession();
    const userId = auth.session?.user.id;
    if (!userId) return { error: new Error('Sessão expirada. Volte a entrar.') };
    const { data, error } = await supabase
      .from('primavera_sync')
      .update({ tratado: true, tratado_por: userId, tratado_em: new Date().toISOString() })
      .eq('id', id)
      .select('id');
    if (error) return { error: new Error(error.message) };
    if (!data?.length) return { error: new Error('Sem permissão para alterar esta linha.') };
    return { error: null };
  },
};
