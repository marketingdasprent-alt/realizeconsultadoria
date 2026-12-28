import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { errorText } from '../lib/errors';
import { noticeService as service, type Notice, type NoticeInput } from '../services/noticeService';

const KEY = ['admin', 'settings', 'notices'] as const;

/** Avisos publicados e as empresas para que se pode publicar. */
export const useNotices = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const notices = useQuery({ queryKey: KEY, queryFn: service.load, staleTime: 60_000 });
  const companies = useQuery({
    queryKey: ['admin', 'settings', 'notice-companies', user?.id],
    queryFn: service.companies,
    staleTime: 5 * 60_000,
  });
  const action = useMutation({
    mutationFn: ({ run }: { run: () => Promise<void>; done?: string }) => run(),
    onSuccess: (_data, { done }) => {
      if (done) toast({ title: done });
    },
    onError: (error: unknown) =>
      toast({
        title: 'A alteração não ficou guardada',
        description: errorText(error),
        variant: 'destructive',
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const perform = (run: () => Promise<void>, done?: string): Promise<boolean> =>
    action.mutateAsync({ run, done }).then(
      () => true,
      () => false
    );
  return {
    notices: notices.data ?? [],
    companies: companies.data?.all ?? [],
    mine: companies.data?.mine ?? [],
    isLoading: notices.isLoading || companies.isLoading,
    isError: notices.isError || companies.isError,
    refetch: () => {
      void notices.refetch();
      void companies.refetch();
    },
    isSaving: action.isPending,
    save: (id: string | null, input: NoticeInput) =>
      perform(
        async () => {
          if (id) return service.update(id, input);
          if (!user) throw new Error('Sessão não encontrada');
          return service.create(input, user.id);
        },
        id ? 'Aviso guardado' : 'Aviso publicado'
      ),
    toggle: (notice: Notice) =>
      perform(() => service.update(notice.id, { is_active: !notice.is_active })),
    remove: (id: string) => perform(() => service.remove(id), 'Aviso apagado'),
  };
};
