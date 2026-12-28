import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { errorText } from '../lib/errors';
import { reorder } from '../lib/reorder';
import {
  supportSettingsService as service,
  type SubjectInput,
  type SupportSubject,
  type SupportTeam,
  type TeamInput,
} from '../services/supportSettingsService';

const KEY = ['support', 'settings'] as const;
const NO_TEAMS: SupportTeam[] = [];
const NO_SUBJECTS: SupportSubject[] = [];

interface Action {
  run: () => Promise<void>;
  done?: string;
}

/** Departamentos que respondem e assuntos dos pedidos, com tudo o que se pode fazer a cada um. */
export const useSupportSettings = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: KEY, queryFn: service.load, staleTime: 60_000 });
  const teams = query.data?.teams ?? NO_TEAMS;
  const subjects = query.data?.subjects ?? NO_SUBJECTS;

  const action = useMutation({
    mutationFn: ({ run }: Action) => run(),
    onSuccess: (_data, { done }) => {
      if (done) toast({ title: done });
    },
    onError: (error: unknown) =>
      toast({
        title: 'A alteração não ficou guardada',
        description: errorText(error),
        variant: 'destructive',
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['support'] }),
  });
  const perform = (run: () => Promise<void>, done?: string): Promise<boolean> =>
    action.mutateAsync({ run, done }).then(
      () => true,
      () => false
    );

  return {
    teams,
    subjects,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isSaving: action.isPending,
    saveTeam: (id: string | null, input: TeamInput) =>
      id
        ? perform(() => service.updateTeam(id, input), 'Departamento guardado')
        : perform(() => service.createTeam(input, teams), 'Departamento criado'),
    toggleTeam: (team: SupportTeam) =>
      perform(() => service.updateTeam(team.id, { is_active: !team.is_active })),
    deleteTeam: (id: string) => perform(() => service.deleteTeam(id), 'Departamento apagado'),
    moveTeam: (index: number, direction: -1 | 1) =>
      perform(() => service.saveOrder('support_departments', reorder(teams, index, direction))),
    saveSubject: (id: string | null, input: SubjectInput) =>
      id
        ? perform(() => service.updateSubject(id, input), 'Assunto guardado')
        : perform(() => service.createSubject(input, subjects), 'Assunto criado'),
    toggleSubject: (subject: SupportSubject) =>
      perform(() => service.updateSubject(subject.id, { is_active: !subject.is_active })),
    deleteSubject: (id: string) => perform(() => service.deleteSubject(id), 'Assunto apagado'),
    /** Muda a ordem dentro do mesmo departamento. */
    moveSubject: (items: SupportSubject[], index: number, direction: -1 | 1) =>
      perform(() => service.saveOrder('support_ticket_subjects', reorder(items, index, direction))),
  };
};

export type SupportSettings = ReturnType<typeof useSupportSettings>;
