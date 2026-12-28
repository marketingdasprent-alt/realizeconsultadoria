import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { DepartmentLeader } from '@/modules/social/lib/orgchart';

// org_department_leads ainda não está nos tipos gerados.
const untyped = supabase as unknown as SupabaseClient;

/** Quem lidera cada departamento, também para contas só de administração (sem Workspace). */
export const useDepartmentLeaders = () =>
  useQuery({
    queryKey: ['org-department-leads', 'settings'],
    staleTime: 60_000,
    queryFn: async (): Promise<DepartmentLeader[]> => {
      const { data, error } = await untyped.rpc('org_department_leads');
      if (error) throw error;
      return ((data ?? []) as { employee_id: string; department: string }[]).map(row => ({
        employeeId: row.employee_id,
        department: row.department,
      }));
    },
  });
