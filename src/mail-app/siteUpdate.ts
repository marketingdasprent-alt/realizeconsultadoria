// Versão nova do site com a app aberta. A app de Windows fica dias seguidos aberta (na área de
// notificação) e o site só era trocado ao reabrir: as novidades (como o «Usar IA») não chegavam.
// Cada publicação muda o service worker (versao.txt no vite.config.ts); quando ele se troca,
// a página recarrega sozinha, mas só quando ninguém está a usar a janela.
import { composeSession } from '@/modules/webmail/lib/composeSession';

/** Procurar de hora a hora com a app aberta e ao voltar à janela (no máximo 1x a cada 15 min). */
export const CHECK_EVERY_MS = 60 * 60_000;
export const CHECK_ON_RETURN_MS = 15 * 60_000;
/** Com uma mensagem a meio ou alguém a mexer na janela, volta a ver se já se pode recarregar. */
export const RELOAD_RETRY_MS = 30_000;
/** Sem tocar na janela há 2 min (ou com ela escondida), já não se está a usar. */
export const IDLE_MS = 2 * 60_000;

let lastInput = Date.now();
let tracking = false;
const markInput = () => {
  lastInput = Date.now();
};
const trackInput = () => {
  if (tracking) return;
  tracking = true;
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'])
    window.addEventListener(type, markInput, { capture: true, passive: true });
  // Quem acabou de voltar à janela está a olhar para ela.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') markInput();
  });
};

/** Alguém está a usar a janela agora: está à frente e mexeram nela há pouco. */
export const inUse = () =>
  document.visibilityState === 'visible' && Date.now() - lastInput < IDLE_MS;

/** Procura a versão nova do site; quando a encontra, o service worker troca-a sozinho. */
export const watchForSiteUpdates = (registration: Pick<ServiceWorkerRegistration, 'update'>) => {
  trackInput();
  let lastCheck = Date.now();
  const check = (minGap: number) => {
    if (Date.now() - lastCheck < minGap) return;
    lastCheck = Date.now();
    registration.update().catch(() => undefined);
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') check(CHECK_ON_RETURN_MS);
  };
  document.addEventListener('visibilitychange', onVisible);
  const timer = setInterval(() => check(0), CHECK_EVERY_MS);
  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    clearInterval(timer);
  };
};

let waiting: ReturnType<typeof setInterval> | null = null;

/**
 * Passa para a versão nova sem perder nada nem interromper: com uma mensagem a meio (por enviar)
 * espera que a enviem, guardem ou fechem; a ler ou a mexer na janela, espera que a escondam ou a
 * deixem parada. Só então recarrega.
 */
export const reloadWhenIdle = (
  reload: () => void = () => window.location.reload(),
  busy: () => boolean = () => composeSession.all().length > 0 || inUse()
) => {
  if (!busy()) {
    reload();
    return;
  }
  if (waiting) return;
  waiting = setInterval(() => {
    if (busy()) return;
    if (waiting) clearInterval(waiting);
    waiting = null;
    reload();
  }, RELOAD_RETRY_MS);
};
