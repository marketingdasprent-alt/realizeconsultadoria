import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';

export interface MyEquipment {
  equipments: {
    id: string;
    category: string | null;
    brand: string | null;
    model: string | null;
    serial: string | null;
    number: string | null;
  }[];
  phones: { id: string; number: string; operator: string | null; label: string | null }[];
  keys: number | null;
}

const DEMO: MyEquipment = {
  equipments: [
    {
      id: 'd1',
      category: 'Portátil',
      brand: 'Lenovo',
      model: 'ThinkPad E14',
      serial: 'PF3X9Z',
      number: 'EQ-012',
    },
  ],
  phones: [{ id: 'p1', number: '912 345 678', operator: 'MEO', label: 'Telemóvel de serviço' }],
  keys: 2,
};

/** Equipamentos, telemóveis e chaves atribuídos à própria pessoa. */
export const useMyEquipment = () => {
  const { isPreview, user } = useWorkspace();
  const query = useQuery({
    queryKey: ['my-equipment', user.userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_equipment');
      if (error) throw error;
      return data as unknown as MyEquipment;
    },
    enabled: !isPreview,
    staleTime: 5 * 60_000,
  });
  return { ...query, data: isPreview ? DEMO : query.data };
};
