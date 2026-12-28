import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { errorText } from '../lib/errors';
import { emailListService as service, type EmailListId } from '../services/emailListService';

// Dentro de 'support': mudar um departamento de suporte também refresca estas listas.
const KEY = ['support', 'settings-emails'] as const;

/** Quem recebe e-mail da plataforma, com juntar, ligar/desligar e tirar. */
export const useEmailLists = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: KEY, queryFn: service.load, staleTime: 60_000 });
  const action = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onError: (error: unknown) =>
      toast({
        title: 'A alteração não ficou guardada',
        description: errorText(error),
        variant: 'destructive',
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  return {
    lists: query.data,
    isError: query.isError,
    refetch: query.refetch,
    isSaving: action.isPending,
    add: (list: EmailListId, email: string): Promise<boolean> =>
      action
        .mutateAsync(() => service.add(list, email))
        .then(
          () => true,
          () => false
        ),
    setActive: (list: EmailListId, id: string, isActive: boolean) =>
      action.mutate(() => service.setActive(list, id, isActive)),
    remove: (list: EmailListId, id: string) => action.mutate(() => service.remove(list, id)),
  };
};
