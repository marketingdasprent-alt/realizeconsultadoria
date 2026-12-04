import { supabase } from '@/integrations/supabase/client';

export const equipmentService = {
  /**
   * Obtém equipamentos atribuídos a um colaborador
   */
  getByEmployeeId: async (employeeId: string) => {
    try {
      const { data, error } = await supabase
        .from('equipments')
        .select('*')
        .eq('employee_id', employeeId)
        .order('brand');

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  /**
   * Obtém todos os equipamentos com paginação opcional
   */
  getAll: async () => {
    try {
      const { data, error } = await supabase
        .from('equipments')
        .select('*, employees(name)')
        .order('brand');

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  /**
   * Cria uma categoria de equipamento (a BD só deixa a equipa da plataforma)
   */
  createCategory: async (name: string) => {
    try {
      const { data, error } = await supabase
        .from('equipment_categories')
        .insert({ name })
        .select('id, name, icon')
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },
};
