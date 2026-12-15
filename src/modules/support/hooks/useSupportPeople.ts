// Nome e fotografia de quem responde aos tickets (admin, equipa e colaborador usam o mesmo).
import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { avatarUrl } from '@/modules/workspace/lib/avatars';
import { supportService, type SupportPerson } from '../services/supportService';

export interface SupportPeople {
  /** Nome da pessoa, ou null se não for conhecida (ainda a carregar ou fora da vista). */
  nameOf: (userId: string | null | undefined) => string | null;
  /** Endereço da fotografia, ou null (as iniciais ficam a cargo do avatar). */
  photoOf: (userId: string | null | undefined) => string | null;
}

/** Procura as pessoas de uma vez (uma chamada por conjunto de ids, em cache). */
export const useSupportPeople = (userIds: (string | null | undefined)[]): SupportPeople => {
  const key = [...new Set(userIds.filter((id): id is string => !!id))].sort().join(',');
  const ids = useMemo(() => (key ? key.split(',') : []), [key]);
  const { data } = useQuery({
    queryKey: ['support', 'people', key],
    queryFn: async () => {
      const { data: rows, error } = await supportService.people(ids);
      if (error) throw error;
      return rows;
    },
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    // Ao mudar o conjunto de ids os nomes já conhecidos não desaparecem enquanto chega a nova lista.
    placeholderData: keepPreviousData,
  });
  return useMemo(() => {
    const byId = new Map<string, SupportPerson>(
      (data ?? []).map(person => [person.user_id, person])
    );
    return {
      nameOf: id => (id ? (byId.get(id)?.name ?? null) : null),
      photoOf: id => avatarUrl(id ? byId.get(id)?.avatar_path : null),
    };
  }, [data]);
};
