import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { buildAdminRows, type CompanyViewers, type PlatformAdmin } from '../lib/adminsTable';
import { sharingService } from '../services/sharingService';

/**
 * Quem administra ou gere cada empresa que posso gerir, numa lista só (uma linha por pessoa).
 * Usa a mesma chave que useCompanyViewers, por isso adicionar/retirar atualiza tudo.
 */
export const useAdminsOverview = (
  companies: readonly { id: string; name: string }[],
  platformAdmins: readonly PlatformAdmin[]
) => {
  const queries = useQueries({
    queries: companies.map(company => ({
      queryKey: ['admin', 'sharing', 'viewers', company.id],
      queryFn: () => sharingService.companyViewers(company.id),
      retry: 1,
    })),
  });

  const lists: CompanyViewers[] = companies.map((company, index) => ({
    company,
    viewers: queries[index]?.data ?? [],
  }));
  const signature = queries.map(q => q.dataUpdatedAt).join(',');
  const rows = useMemo(
    () => buildAdminRows(lists, platformAdmins),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `lists` muda quando muda a assinatura
    [signature, companies, platformAdmins]
  );

  return {
    rows,
    /** As listas por empresa (para os candidatos de «Novo administrador»). */
    viewersOf: (companyId: string) =>
      queries[companies.findIndex(c => c.id === companyId)]?.data ?? [],
    isLoading: queries.some(q => q.isLoading),
    error: queries.find(q => q.error)?.error ?? null,
    refetch: () => Promise.all(queries.map(q => q.refetch())),
  };
};
