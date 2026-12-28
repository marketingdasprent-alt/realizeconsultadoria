import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import { isMfaUnavailable, mfaErrorMessage } from '@/modules/auth/lib/mfa';
import { mfaService, type Enrollment } from '@/modules/auth/services/mfaService';

export type TwoFactorView =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'off' }
  | { kind: 'enrolling'; enrollment: Enrollment }
  | { kind: 'on'; factorId: string; disabling: boolean };

/** Confirmação em dois passos (código da app de autenticação): estado, ligar e desligar. */
export const useTwoFactor = (isPreview: boolean) => {
  const [view, setView] = useState<TwoFactorView>({ kind: isPreview ? 'off' : 'loading' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setView({ kind: 'loading' });
    try {
      const { active } = await mfaService.status();
      setView(active ? { kind: 'on', factorId: active.id, disabling: false } : { kind: 'off' });
    } catch {
      setView({ kind: 'error' });
    }
  }, []);

  useEffect(() => {
    if (!isPreview) void load();
  }, [isPreview, load]);

  const start = async () => {
    if (isPreview) {
      toast({ title: 'Pré-visualização: sem contas reais' });
      return;
    }
    setBusy(true);
    try {
      setView({ kind: 'enrolling', enrollment: await mfaService.startEnrollment() });
    } catch (error) {
      toast({
        title: isMfaUnavailable(error)
          ? 'Ainda não está disponível'
          : 'Não foi possível começar a configuração',
        description: mfaErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (factorId: string) => {
    await mfaService.cancelEnrollment(factorId);
    void load();
  };

  const confirm = async (factorId: string, code: string): Promise<string | null> => {
    try {
      await mfaService.verify(factorId, code);
    } catch (error) {
      return mfaErrorMessage(error);
    }
    toast({ title: 'Confirmação em dois passos ativa' });
    setView({ kind: 'on', factorId, disabling: false });
    return null;
  };

  const disable = async (factorId: string, code: string): Promise<string | null> => {
    try {
      // Desligar exige a sessão confirmada: o código da app prova que é a própria pessoa.
      await mfaService.verify(factorId, code);
      await mfaService.disable(factorId);
    } catch (error) {
      return mfaErrorMessage(error);
    }
    toast({ title: 'Confirmação em dois passos desativada' });
    setView({ kind: 'off' });
    return null;
  };

  const askToDisable = (disabling: boolean) =>
    setView(current => (current.kind === 'on' ? { ...current, disabling } : current));

  return { view, busy, load, start, cancel, confirm, disable, askToDisable };
};
