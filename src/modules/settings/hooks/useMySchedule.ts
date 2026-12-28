import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import {
  DEFAULT_SCHEDULE,
  scheduleService,
  type WorkSchedule,
} from '@/modules/timeclock/services/scheduleService';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';

/** O horário da própria pessoa (o da casa, enquanto não escolher outro). */
export const useMySchedule = () => {
  const { user, isPreview } = useWorkspace();
  const qc = useQueryClient();
  const queryKey = ['work-schedule', user.userId];
  const query = useQuery({
    queryKey,
    queryFn: () => scheduleService.get(user.userId),
    enabled: !isPreview,
  });
  const save = useMutation({
    mutationFn: async (schedule: WorkSchedule) => {
      if (isPreview) return;
      const { error } = await scheduleService.save(user.userId, schedule);
      if (error) throw error;
    },
    onSuccess: (_, schedule) => {
      if (isPreview) {
        toast({ title: 'Horário guardado (pré-visualização)' });
        return;
      }
      qc.setQueryData(queryKey, schedule);
      toast({
        title: 'Horário guardado',
        description: 'Os avisos passam a seguir este horário.',
      });
    },
    onError: () => toast({ title: 'O horário não foi guardado', variant: 'destructive' }),
  });
  const saved = isPreview || query.isSuccess ? (query.data ?? DEFAULT_SCHEDULE) : null;
  return { saved, isError: query.isError, refetch: query.refetch, save };
};
