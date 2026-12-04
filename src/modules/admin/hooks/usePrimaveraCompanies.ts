import { useQuery } from '@tanstack/react-query';
import { primaveraService, type PrimaveraCompany } from '../services/primaveraService';

interface UsePrimaveraCompaniesResult {
  companies: PrimaveraCompany[];
  isLoading: boolean;
  error: string | null;
}

/** Entidades patronais do PRIMAVERA (ativas, por nome) para as listas da ficha. */
export const usePrimaveraCompanies = (): UsePrimaveraCompaniesResult => {
  const query = useQuery({
    queryKey: ['primavera-companies'],
    queryFn: async () => {
      const { data, error } = await primaveraService.getActiveCompanies();
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 10 * 60 * 1000,
  });
  return {
    companies: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error ? 'Não foi possível carregar as entidades patronais do PRIMAVERA' : null,
  };
};
