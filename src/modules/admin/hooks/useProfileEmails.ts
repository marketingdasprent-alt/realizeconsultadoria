import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * O email da ficha (profiles) de cada conta. Comparado com o email de login, mostra as contas
 * misturadas (login num email pessoal, ficha no da empresa), que se reparam no «⋯».
 */
export const useProfileEmails = (userIds: readonly string[]) =>
  useQuery({
    queryKey: ['admin', 'profile-emails', [...userIds].sort().join(',')],
    enabled: userIds.length > 0,
    staleTime: 60_000,
    queryFn: async (): Promise<Map<string, string>> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, email')
        .in('user_id', [...userIds]);
      if (error) throw error;
      return new Map(
        (data ?? []).filter(p => p.email).map(p => [p.user_id, (p.email as string).trim()])
      );
    },
  });

/** Ficha e login com emails diferentes (sem contar maiúsculas). */
export const isMixedAccount = (loginEmail: string, profileEmail: string | undefined): boolean =>
  !!profileEmail && profileEmail.toLowerCase() !== loginEmail.trim().toLowerCase();
