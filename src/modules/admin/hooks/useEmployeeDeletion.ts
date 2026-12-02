import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { employeeService } from '../services/employeeService';
import { ADMIN_PEOPLE_KEY } from './useAdminPeople';

export interface DeletionTarget {
  employeeId: string;
  name: string;
}

/** Eliminar um colaborador a partir do Diretório: pede confirmação, elimina e atualiza as listas. */
export const useEmployeeDeletion = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<DeletionTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirm = async () => {
    if (!target) return;
    setIsDeleting(true);
    let error: unknown = null;
    try {
      ({ error } = await employeeService.delete(target.employeeId));
    } catch (thrown) {
      error = thrown;
    } finally {
      setIsDeleting(false);
    }
    if (error) {
      toast({
        title: 'Erro',
        description: error instanceof Error ? error.message : 'Ocorreu um erro ao eliminar.',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: 'Colaborador eliminado' });
    setTarget(null);
    // O Diretório de administração e o dos colegas (a pessoa já não deve aparecer em nenhum)
    queryClient.invalidateQueries({ queryKey: [...ADMIN_PEOPLE_KEY] });
    queryClient.invalidateQueries({ queryKey: ['chat', 'directory'] });
  };

  return { target, setTarget, isDeleting, confirm };
};
