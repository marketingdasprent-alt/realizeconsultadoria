import { useQuery } from '@tanstack/react-query';
import { profileService } from '../services/profileService';
import { useEmployeeAvatars } from './useEmployeeAvatars';

/** Conta de administração → conta de trabalho da mesma ficha (a fotografia está na de trabalho). */
export const useAdminAccountLinks = () => {
  const { data } = useQuery({
    queryKey: ['admin', 'avatar-links'],
    queryFn: async () => {
      const { data: rows, error } = await profileService.getAdminAccountLinks();
      if (error) throw error;
      return new Map((rows ?? []).map(row => [row.admin_user_id, row.user_id]));
    },
    staleTime: 5 * 60_000,
  });
  return data;
};

/**
 * Fotografia de uma pessoa nas listas de administração (a mesma dos Colaboradores). Quem entra
 * pela conta de administração ligada à ficha usa a fotografia da conta de trabalho.
 */
export const usePersonAvatars = () => {
  const avatarOf = useEmployeeAvatars();
  const links = useAdminAccountLinks();
  return (userId: string | null | undefined): string | null =>
    avatarOf(userId) ?? avatarOf(userId ? links?.get(userId) : null);
};
