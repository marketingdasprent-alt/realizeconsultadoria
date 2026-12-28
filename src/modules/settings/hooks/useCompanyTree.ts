import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useCompanyScope } from '@/modules/admin/context/CompanyScopeContext';
import { useAllGroups } from '@/modules/admin/hooks/useSharing';
import { inScope } from '@/modules/admin/lib/companyScope';
import { groupOverview } from '@/modules/admin/lib/sharing';
import { companyService } from '@/modules/admin/services/companyService';
import { companyTree } from '../lib/companyTree';
import { usePeople } from './usePeople';

/** Empresas arrumadas por grupo, com o nº de pessoas de cada uma. */
export const useCompanyTree = (search: string) => {
  const { isSuperAdmin } = useAdminPermissions();
  const { ids } = useCompanyScope();
  const companies = useQuery({
    queryKey: ['admin', 'settings', 'companies'],
    queryFn: async () => {
      const { data, error } = await companyService.getAll();
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    // Criar e editar empresas é noutra página: ao voltar, confirma sem esconder a lista.
    refetchOnMount: 'always',
  });
  const groups = useAllGroups(isSuperAdmin);
  const { people, canSee, isSuccess } = usePeople();

  const tree = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of people) {
      if (p.company_id) counts.set(p.company_id, (counts.get(p.company_id) ?? 0) + 1);
    }
    return companyTree(
      (companies.data ?? []).filter(c => inScope(ids, c.id)),
      groupOverview(groups.data ?? []),
      canSee && isSuccess ? counts : null,
      search
    );
  }, [companies.data, groups.data, people, canSee, isSuccess, ids, search]);

  return {
    tree,
    isLoading: companies.isLoading || (isSuperAdmin && groups.isLoading),
    isError: companies.isError || groups.isError,
    refetch: () => {
      void companies.refetch();
      if (isSuperAdmin) void groups.refetch();
    },
  };
};
