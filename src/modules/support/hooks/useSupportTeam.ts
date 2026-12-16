// A equipa de cada departamento de suporte: as pessoas adicionadas ao departamento mais a equipa
// ligada pela ficha do colaborador. Quem pode ver o quê decide a BD (RPC support_department_people).
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supportService } from '../services/supportService';

export const SUPPORT_TEAM_KEY = ['support', 'team'] as const;

export interface SupportTeam {
  /** Quem atende estes departamentos, sem repetições. Vazio enquanto carrega ou sem equipa. */
  membersOf: (departmentIds: readonly string[]) => string[];
}

export const useSupportTeam = (enabled = true): SupportTeam => {
  const { data } = useQuery({
    queryKey: SUPPORT_TEAM_KEY,
    queryFn: async () => {
      const { data: rows, error } = await supportService.departmentPeople();
      if (error) throw error;
      return rows;
    },
    enabled,
    staleTime: 60_000,
  });
  return useMemo(() => {
    const byDepartment = new Map<string, string[]>();
    for (const row of data ?? []) {
      byDepartment.set(row.support_department_id, [
        ...(byDepartment.get(row.support_department_id) ?? []),
        row.user_id,
      ]);
    }
    return {
      membersOf: departmentIds => [
        ...new Set(departmentIds.flatMap(id => byDepartment.get(id) ?? [])),
      ],
    };
  }, [data]);
};
