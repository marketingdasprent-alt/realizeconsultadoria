import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface PersonWorkContacts {
  email: string | null;
  phone: string | null;
}

/**
 * Contactos da empresa atribuídos a uma pessoa (o mesmo critério do diretório dos colegas): o email
 * do acesso «Email Pessoal» de que é dona e o telemóvel atribuído na lista de telefones. Nunca o
 * email nem o telefone pessoais da ficha.
 */
export const usePersonWorkContacts = (employeeId: string) =>
  useQuery({
    queryKey: ['admin', 'person-work-contacts', employeeId],
    queryFn: async (): Promise<PersonWorkContacts> => {
      const [phones, accesses] = await Promise.all([
        supabase
          .from('phones')
          .select('phone_number')
          .eq('employee_id', employeeId)
          .order('created_at')
          .limit(1),
        supabase
          .from('accesses')
          .select('username, access_categories!inner(name)')
          .eq('employee_id', employeeId)
          .eq('access_categories.name', 'Email Pessoal')
          .like('username', '%_@_%')
          .order('created_at')
          .limit(1),
      ]);
      if (phones.error) throw phones.error;
      if (accesses.error) throw accesses.error;
      return {
        phone: phones.data?.[0]?.phone_number ?? null,
        email: accesses.data?.[0]?.username ?? null,
      };
    },
    staleTime: 60_000,
  });
