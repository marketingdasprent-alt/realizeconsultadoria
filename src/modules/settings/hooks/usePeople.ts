import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { ADMIN_PERMISSIONS_KEY, useAdminPermissions } from '@/hooks/useAdminPermissions';
import { ADMIN_PEOPLE_KEY, useAdminPeople } from '@/modules/admin/hooks/useAdminPeople';
import { superAdminIds } from '@/modules/admin/services/employeeAdminService';
import { employeeService } from '@/modules/admin/services/employeeService';
import { errorText } from '../lib/errors';
import { functionAccessService } from '../services/functionAccessService';

const NOBODY: never[] = [];

export interface FunctionChange {
  employeeId: string;
  name: string;
  position: string;
  /** Só muda quando a função pertence a um departamento. */
  department?: string;
}

/** Pessoas das empresas escolhidas no menu: `people` só com ficha ativa, `everyone` com todas. */
export const usePeople = () => {
  const { isSuperAdmin, canView } = useAdminPermissions();
  const canSee = isSuperAdmin || canView('employees');
  const query = useAdminPeople(canSee);
  const people = useMemo(() => (query.data ?? []).filter(p => p.is_active), [query.data]);
  return { ...query, people, everyone: query.data ?? NOBODY, canSee };
};

export type SettingsPerson = ReturnType<typeof usePeople>['people'][number];

/** Quem tem esta função como adicional na ficha (docs/funcoes-adicionais.md). */
export const useExtraHolders = (positionId: string | null) =>
  useQuery({
    queryKey: ['admin', 'catalog-people', positionId],
    queryFn: () => functionAccessService.extraHolders(positionId as string),
    enabled: !!positionId,
  });

export const useSuperAdminIds = (enabled: boolean) =>
  useQuery({
    queryKey: ['admin', 'super-admin-ids'],
    queryFn: superAdminIds,
    enabled,
    staleTime: 60_000,
  });

/** Muda a função na ficha. O acesso vem da função, por isso refresca também as permissões. */
export const useChangeFunction = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ employeeId, position, department }: FunctionChange) => {
      const { error } = await employeeService.update(employeeId, {
        position,
        ...(department ? { department } : {}),
      });
      if (error) throw error;
    },
    onSuccess: (_data, { name, position }) => toast({ title: `${name} passou a ${position}` }),
    onError: (error: unknown) =>
      toast({
        title: 'Não foi possível mudar a função',
        description: errorText(error),
        variant: 'destructive',
      }),
    onSettled: () =>
      Promise.all(
        [
          ADMIN_PEOPLE_KEY,
          ADMIN_PERMISSIONS_KEY,
          ['admin', 'catalog-usage'],
          ['admin', 'catalog-people'],
          ['admin', 'position-admin-summary'],
          ['org-department-leads'],
        ].map(queryKey => queryClient.invalidateQueries({ queryKey }))
      ),
  });
};
