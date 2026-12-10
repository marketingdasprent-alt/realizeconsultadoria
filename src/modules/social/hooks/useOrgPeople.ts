import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { compareText } from '@/lib/text';
import type { DirectoryPerson } from '@/modules/messenger/types';
import type { DepartmentLeader } from '../lib/orgchart';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';

// org_chart_people (supabase/migrations/20261210120000_org_chart_people.sql) ainda não está nos
// tipos gerados.
const untyped = supabase as unknown as SupabaseClient;

/** Pessoa do organograma: a do diretório mais a empresa (o organograma do grupo junta várias). */
export interface OrgPerson extends DirectoryPerson {
  companyId: string;
  companyName: string;
}

interface OrgRow {
  user_id: string;
  employee_id: string;
  name: string;
  position: string | null;
  department: string | null;
  company_id: string;
  company_name: string;
  manager_employee_id: string | null;
}

/**
 * Organograma de quem não escolhe empresas no menu: a própria empresa e as empresas do mesmo
 * grupo (só dados profissionais: nome, cargo, departamento, empresa e chefia).
 */
export const useOrgPeople = (enabled = true) => {
  const { user, isPreview, mailOnly } = useWorkspace();
  return useQuery({
    queryKey: ['org-chart-people', user.userId],
    enabled: enabled && !isPreview && !mailOnly,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<OrgPerson[]> => {
      const { data, error } = await untyped.rpc('org_chart_people');
      if (error) throw error;
      return ((data ?? []) as OrgRow[]).map(row => ({
        userId: row.user_id,
        employeeId: row.employee_id,
        name: row.name,
        position: row.position,
        department: row.department,
        email: null,
        managerEmployeeId: row.manager_employee_id,
        companyId: row.company_id,
        companyName: row.company_name,
      }));
    },
  });
};

/** Nome do grupo (ou grupos) da minha empresa, para o título do organograma do grupo. */
export const useMyGroupName = (enabled = true) => {
  const { user, isPreview } = useWorkspace();
  return useQuery({
    queryKey: ['org-chart-group-name', user.userId],
    enabled: enabled && !isPreview,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<string | null> => {
      // A leitura de company_groups só devolve os grupos das minhas empresas.
      const { data, error } = await untyped.from('company_groups').select('name');
      if (error) throw error;
      const names = ((data ?? []) as { name: string }[]).map(row => row.name).sort(compareText);
      return names.length ? names.join(' · ') : null;
    },
  });
};

/**
 * Quem lidera cada departamento pelas funções (org_department_leads,
 * supabase/migrations/20261210120000_org_lideres_departamento.sql). Se falhar, ninguém tem coroa.
 */
export const useDepartmentLeads = () => {
  const { user, isPreview, mailOnly } = useWorkspace();
  return useQuery({
    queryKey: ['org-department-leads', user.userId],
    enabled: !isPreview && !mailOnly,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<DepartmentLeader[]> => {
      const { data, error } = await untyped.rpc('org_department_leads');
      if (error) throw error;
      return ((data ?? []) as { employee_id: string; department: string }[]).map(row => ({
        employeeId: row.employee_id,
        department: row.department,
      }));
    },
  });
};
