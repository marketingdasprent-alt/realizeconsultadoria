import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { adminAccessErrorMessage, employeeAdminService } from '../services/employeeAdminService';

/** Ficha → "É administrador": estado, grupos escolhidos e guardar (super admin). */
export const useEmployeeAdminAccess = (
  employee: { id: string; user_id: string | null },
  enabled: boolean,
  onChanged: () => void
) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const userId = employee.user_id;
  const stateKey = ['admin', 'employee-admin-access', userId];

  const groups = useQuery({
    queryKey: ['admin', 'admin-group-options'],
    queryFn: employeeAdminService.groups,
    enabled,
  });
  const state = useQuery({
    queryKey: stateKey,
    queryFn: () => employeeAdminService.state(userId!),
    enabled: enabled && !!userId,
  });

  const [isAdmin, setIsAdmin] = useState(false);
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const savedIsAdmin = state.data?.isAdmin ?? false;
  // Só os grupos ativos: um grupo desativado não aparece na lista nem se pode desmarcar, e o
  // servidor recusa-o. Ao guardar, a conta sai dele.
  const activeIds = new Set((groups.data ?? []).map(group => group.id));
  const savedGroups = (state.data?.groupIds ?? []).filter(id => activeIds.has(id));
  const savedKey = savedGroups.slice().sort().join(',');

  // Ao carregar (ou depois de guardar), o formulário volta ao que está gravado.
  useEffect(() => {
    if (!state.data) return;
    setIsAdmin(state.data.isAdmin);
    setGroupIds(savedGroups);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.data?.isAdmin, savedKey]);

  const toggleGroup = (id: string, checked: boolean) =>
    setGroupIds(current =>
      checked ? [...new Set([...current, id])] : current.filter(groupId => groupId !== id)
    );

  const currentKey = groupIds.slice().sort().join(',');
  const isDirty = isAdmin !== savedIsAdmin || (isAdmin && currentKey !== savedKey);
  const missingGroup = isAdmin && groupIds.length === 0;

  const save = async () => {
    if (missingGroup || !isDirty) return;
    setIsSaving(true);
    const { error } = await employeeAdminService.save(employee.id, isAdmin ? groupIds : []);
    setIsSaving(false);
    if (error) {
      toast({
        title: 'Não foi possível guardar o acesso',
        description: adminAccessErrorMessage(error),
        variant: 'destructive',
      });
      return;
    }
    toast({
      title: isAdmin ? 'Acesso de administrador guardado' : 'Acesso de administrador retirado',
      description: isAdmin
        ? 'Na próxima entrada já pode passar para o admin pelo botão do topo.'
        : undefined,
    });
    await queryClient.invalidateQueries({ queryKey: stateKey });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'admin-accounts'] });
    onChanged();
  };

  return {
    groups: groups.data ?? [],
    isLoading: groups.isLoading || state.isLoading,
    loadError: groups.isError || state.isError,
    retry: () => {
      void groups.refetch();
      void state.refetch();
    },
    savedIsAdmin,
    isAdmin,
    setIsAdmin,
    groupIds,
    toggleGroup,
    isDirty,
    missingGroup,
    isSaving,
    save,
    reset: () => {
      setIsAdmin(savedIsAdmin);
      setGroupIds(savedGroups);
    },
  };
};
