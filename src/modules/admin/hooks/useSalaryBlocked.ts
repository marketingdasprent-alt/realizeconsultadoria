import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useAuthOptional } from '@/contexts/AuthContext';

// rz_salary_blocked ainda não está nos tipos gerados.
const untyped = supabase as unknown as SupabaseClient;

/**
 * A conta com sessão está na lista sem acesso a salários e ao financeiro (rz_salary_blocked).
 * Enquanto carrega ou se a leitura falhar, conta como não bloqueada: a base já não lhe devolve os
 * dados, por isso o ecrã só esconde o que ficaria vazio.
 */
export const useSalaryBlocked = () => {
  const user = useAuthOptional()?.user;
  const query = useQuery({
    queryKey: ['rz-salary-blocked', user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await untyped.rpc('rz_salary_blocked');
      if (error) throw error;
      return data === true;
    },
  });
  return { blocked: query.data === true, isLoading: query.isLoading };
};
