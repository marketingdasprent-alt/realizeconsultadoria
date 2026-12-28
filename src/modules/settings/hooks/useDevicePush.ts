import { useEffect, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import {
  disablePush,
  enablePush,
  pushState,
  reportPushIssue,
  type PushState,
} from '@/modules/workspace/services/pushService';
import { errorText } from '../lib/errors';

/** Notificações neste dispositivo: em que estado estão e o interruptor. */
export const useDevicePush = () => {
  const { user, isPreview } = useWorkspace();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void pushState().then(next => {
      if (!alive) return;
      setState(next);
      // Bloqueadas ou sem suporte: fica registado o porquê (para o suporte ver)
      if (next === 'denied' || next === 'unsupported') reportPushIssue(`card-${next}`);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = async (): Promise<void> => {
    if (isPreview) {
      toast({ title: 'Pré-visualização: sem notificações reais' });
      return;
    }
    setBusy(true);
    try {
      const next = state === 'on' ? await disablePush() : await enablePush(user.userId);
      setState(next);
      if (next === 'on') toast({ title: 'Notificações ativas neste dispositivo' });
    } catch (error: unknown) {
      toast({
        title: 'Não foi possível mudar as notificações',
        description: errorText(error),
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  return { state, busy, toggle };
};
