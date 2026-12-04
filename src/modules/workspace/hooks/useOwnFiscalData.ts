import { useQuery } from '@tanstack/react-query';
import { fiscalDataService, type OwnFiscalData } from '../services/fiscalDataService';

interface UseOwnFiscalDataResult {
  data: OwnFiscalData | null;
  isLoading: boolean;
  error: string | null;
}

/** Dados fiscais e morada do próprio colaborador (só leitura). */
export const useOwnFiscalData = (employeeId: string | null | undefined): UseOwnFiscalDataResult => {
  const query = useQuery({
    queryKey: ['own-fiscal-data', employeeId],
    queryFn: async () => {
      const { data, error } = await fiscalDataService.getOwn(employeeId!);
      if (error) throw error;
      return data;
    },
    enabled: !!employeeId,
  });
  return {
    data: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error ? 'Não foi possível carregar os dados fiscais' : null,
  };
};
