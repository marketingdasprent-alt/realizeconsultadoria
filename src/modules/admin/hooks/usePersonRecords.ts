import { useQuery } from '@tanstack/react-query';
import { ADMIN_PEOPLE_KEY } from './useAdminPeople';
import { employeeService } from '../services/employeeService';

/**
 * Fichas de uma conta (as que a base deixa ler), sem depender da empresa escolhida no menu.
 * Serve para decidir se `/pessoas/:userId` leva a uma ficha. Chave de administração, nunca `chat*`.
 */
export const usePersonRecords = (userId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...ADMIN_PEOPLE_KEY, 'by-user', userId],
    enabled: enabled && !!userId,
    queryFn: async () => {
      const { data, error } = await employeeService.listForUser(userId);
      if (error || !data) throw error ?? new Error('Sem fichas');
      return data;
    },
    staleTime: 30_000,
  });
