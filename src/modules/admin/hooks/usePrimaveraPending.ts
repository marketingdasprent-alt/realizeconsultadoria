import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCompanyScope } from '../context/CompanyScopeContext';
import { primaveraSyncService, type PrimaveraSyncItem } from '../services/primaveraSyncService';

/** Prefixo comum: marcar como tratado atualiza a lista e o número do menu. */
const KEY = ['admin', 'primavera-pending'] as const;

const useScopeIds = () => {
  const { ids, isLoading } = useCompanyScope();
  const list = ids ? [...ids].sort() : null;
  return { list, key: list ? list.join(',') : 'all', isLoading };
};

interface UsePrimaveraPendingResult {
  items: PrimaveraSyncItem[];
  isLoading: boolean;
  error: string | null;
  markTreated: (id: number) => Promise<void>;
  markingId: number | null;
}

/** Linhas do ecrã «Pendentes PRIMAVERA» (só produção), da empresa ou grupo escolhido no menu. */
export const usePrimaveraPending = (filters: {
  showTreated: boolean;
  showOk: boolean;
}): UsePrimaveraPendingResult => {
  const qc = useQueryClient();
  const scope = useScopeIds();
  const query = useQuery({
    queryKey: [...KEY, 'list', scope.key, filters.showTreated, filters.showOk],
    enabled: !scope.isLoading,
    queryFn: async () => {
      const { data, error } = await primaveraSyncService.list({
        ...filters,
        companyIds: scope.list,
      });
      if (error) throw error;
      return data;
    },
  });
  const mutation = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await primaveraSyncService.markTreated(id);
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error ? 'Não foi possível carregar os pendentes do PRIMAVERA.' : null,
    markTreated: async id => {
      await mutation.mutateAsync(id);
    },
    markingId: mutation.isPending ? (mutation.variables ?? null) : null,
  };
};

/** Nº de problemas por tratar, para o número do menu (atualiza a cada minuto). */
export const usePrimaveraPendingCount = (enabled = true): number => {
  const scope = useScopeIds();
  const { data } = useQuery({
    queryKey: [...KEY, 'count', scope.key],
    enabled: enabled && !scope.isLoading,
    queryFn: async () => {
      const { data: count, error } = await primaveraSyncService.countPending(scope.list);
      if (error) throw error;
      return count;
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
  return data ?? 0;
};
