import { useQuery } from '@tanstack/react-query';
import { employeeService } from '../services/employeeService';
import { useCompanyScope } from '../context/CompanyScopeContext';

/**
 * Início da chave do Diretório de administração. Nunca começa por `chat` nem entra no que se
 * guarda no aparelho (src/lib/query-persist.ts): são dados de gestão, só em memória.
 */
export const ADMIN_PEOPLE_KEY = ['admin', 'people-directory'] as const;

/**
 * Fichas do Diretório de administração (ativas, inativas e sem conta) das empresas escolhidas no
 * menu. Só corre com `enabled` (administrador com o módulo Colaboradores): o colaborador normal
 * nunca faz este pedido. Ao mudar de empresa mantém a lista anterior até chegar a nova.
 */
export const useAdminPeople = (enabled: boolean) => {
  const { ids, isLoading: scopeLoading } = useCompanyScope();
  const scopeKey = ids ? [...ids].sort().join(',') : 'all';
  return useQuery({
    queryKey: [...ADMIN_PEOPLE_KEY, scopeKey],
    enabled: enabled && !scopeLoading,
    queryFn: async () => {
      const { data, error } = await employeeService.listForDirectory(ids ? [...ids] : null);
      if (error || !data) throw error ?? new Error('Sem colaboradores');
      return data;
    },
    staleTime: 30_000,
    placeholderData: previous => previous,
  });
};
