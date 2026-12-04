import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type OwnFiscalData = Pick<
  Database['public']['Tables']['employees']['Row'],
  'nif' | 'niss' | 'address' | 'postal_code' | 'city'
>;

export const fiscalDataService = {
  /**
   * NIF, NISS e morada da própria ficha (só leitura: quem os muda é o admin). O código PRIMAVERA
   * e as horas do contrato não se leem aqui.
   */
  getOwn: async (employeeId: string) => {
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('nif, niss, address, postal_code, city')
        .eq('id', employeeId)
        .maybeSingle();
      if (error) throw error;
      return { data: (data as OwnFiscalData | null) ?? null, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },
};
