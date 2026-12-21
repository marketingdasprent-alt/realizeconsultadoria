import { useEffect, useRef } from 'react';
import { deviceVaultSupported } from '@/lib/encryptedDeviceStore';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { useMailAccounts } from '@/modules/webmail/hooks/useMailAccounts';
import { useUnreadCounts } from '@/modules/webmail/hooks/useUnreadCounts';
import {
  offlineVault,
  pruneOffline,
  setOfflineMailAllowed,
} from '@/modules/webmail/lib/offlineMail';
import {
  forgetOfflineAccount,
  refreshFolders,
  scanAccount,
  stopOfflineSync,
} from '@/modules/webmail/lib/offlineSync';
import { isReaderWindow } from '@/modules/webmail/lib/readerWindow';
import { mailService } from '@/modules/webmail/services/mailService';

/** Espera depois de abrir (o ecrã primeiro) e entre voltas. */
const START_DELAY_MS = 30_000;
const ROUND_MS = 30 * 60_000;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>(resolve => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

/** Só uma janela da app faz a descarga (as do email aberto à parte não). */
let syncOwner = false;

/**
 * Cópia dos emails neste computador (app de Windows, fora dos postos): liga a cópia e, numa só
 * janela, vai descarregando em segundo plano os emails dos últimos 30 dias de cada pasta. Quando
 * o número de por ler de uma caixa sobe, a Entrada dela é lida logo (o email novo fica guardado).
 */
export const OfflineMailSync = ({ enabled }: { enabled: boolean }) => {
  const { user } = useWorkspace();
  const userId = user.userId;
  const { accounts } = useMailAccounts();
  const { counts } = useUnreadCounts(accounts, 60_000);
  const active = enabled && !!userId && deviceVaultSupported();

  useEffect(() => {
    if (!active) return;
    setOfflineMailAllowed(true);
    return () => {
      setOfflineMailAllowed(false);
      stopOfflineSync();
    };
  }, [active]);

  // Volta de meia em meia hora: limpeza, Entrada e Enviados de cada caixa, e a volta completa
  // (30 dias) às pastas que não a tiveram hoje.
  useEffect(() => {
    if (!active || isReaderWindow() || !navigator.locks) return;
    const controller = new AbortController();
    const { signal } = controller;
    void navigator.locks
      .request('rz-offline-mail', { ifAvailable: true }, async lock => {
        if (!lock) return;
        syncOwner = true;
        try {
          await sleep(START_DELAY_MS, signal);
          while (!signal.aborted && (await offlineVault(userId))) {
            const { data, error } = await mailService.listAccounts();
            if (!error && data) {
              await pruneOffline(
                userId,
                data.map(a => a.id)
              );
              const usable = data.filter(a => a.status !== 'reauth');
              for (const account of usable)
                await refreshFolders(userId, account.id, ['inbox', 'sent'], signal);
              for (const account of usable) await scanAccount(userId, account.id, signal);
            }
            await sleep(ROUND_MS, signal);
          }
        } finally {
          syncOwner = false;
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [active, userId]);

  // Chegou email novo a uma caixa (o número de por ler subiu): lê a Entrada dela já.
  const previous = useRef<Record<string, number> | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = counts;
    if (!active || !syncOwner || !before) return;
    const grew = Object.keys(counts).filter(id => id in before && counts[id] > before[id]);
    if (!grew.length) return;
    const controller = new AbortController();
    void (async () => {
      for (const id of grew) await refreshFolders(userId, id, ['inbox'], controller.signal);
    })();
    return () => controller.abort();
  }, [counts, active, userId]);

  // Caixa que saiu da lista (desligada ou partilha retirada): deixa de se descarregar.
  const known = useRef<Set<string>>(new Set());
  useEffect(() => {
    const now = new Set(accounts.map(a => a.id));
    for (const id of known.current) if (!now.has(id)) forgetOfflineAccount(id);
    known.current = now;
  }, [accounts]);

  return null;
};
