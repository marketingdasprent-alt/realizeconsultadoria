import { useCallback, useEffect, useRef, useState } from 'react';

const WINDOW_NAME = 'realize-nova-mensagem';
let windowCount = 0;
const POPOUT_WIDTH = 780;
const POPOUT_HEIGHT = 820;

/**
 * Passa a janela principal para a frente (ela pode estar noutro ecrã, escondida atrás de outras
 * janelas) para a mensagem trazida de volta não ficar fora de vista. O navegador pode recusar.
 */
const bringMainToFront = () => {
  try {
    window.focus();
  } catch {
    // sem permissão: a mensagem fica na janela principal na mesma
  }
};

/** Copia para a janela nova o que dá aspeto à página (folhas de estilo, tema e fontes). */
const copyLook = (target: Window) => {
  const source = document;
  const head = target.document.head;
  source.head.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style').forEach(node => {
    const copy = node.cloneNode(true) as HTMLElement;
    // Endereço completo: a janela nova começa em branco e não sabe de onde partir.
    if (copy instanceof HTMLLinkElement) copy.href = (node as HTMLLinkElement).href;
    head.appendChild(copy);
  });
  const sync = () => {
    const html = target.document.documentElement;
    html.className = source.documentElement.className;
    html.lang = source.documentElement.lang;
    html.setAttribute('style', source.documentElement.getAttribute('style') ?? '');
    target.document.body.className = source.body.className;
  };
  sync();
  // Tema claro/escuro mudado na janela principal: acompanha.
  const observer = new MutationObserver(sync);
  observer.observe(source.documentElement, { attributes: true });
  return () => observer.disconnect();
};

/**
 * Porque fechou a janela: "Trazer de volta" (back), "Minimizar" (minimize: a mensagem fica numa
 * barra em baixo, na janela principal) ou o X do sistema (system).
 */
export type PopoutClosed = 'back' | 'minimize' | 'system';

export interface Popout {
  /** Onde desenhar a mensagem (o corpo da janela nova); null com a janela fechada. */
  container: HTMLElement | null;
  /** Abre a janela (ou passa-a para a frente, se já está aberta). False se o navegador a bloqueou. */
  open: (at?: { left: number; top: number }) => boolean;
  close: (reason?: Exclude<PopoutClosed, 'system'>) => void;
  /** Mostra a janela à frente, mesmo minimizada na barra de tarefas (abre-a de novo). */
  show: () => boolean;
}

interface Place {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Lugar e tamanho da janela, só se está à vista: minimizada, o Windows põe-na fora do ecrã e
 * com um tamanho mínimo, e reabri-la aí deixava-a invisível.
 */
const placeOf = (target: Window): Place | null =>
  target.document.visibilityState === 'visible'
    ? {
        left: target.screenX,
        top: target.screenY,
        width: target.innerWidth,
        height: target.innerHeight,
      }
    : null;

/**
 * Janela própria do navegador (para levar a mensagem a outro monitor). A mensagem continua a
 * viver na janela principal e desenha-se na nova por um portal: o rascunho, o envio e os anexos
 * são os mesmos. Se a janela nova fechar, `onClosed` avisa porquê.
 */
export const useWindowPopout = (
  active: boolean,
  onClosed: (reason: PopoutClosed) => void
): Popout => {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const popup = useRef<Window | null>(null);
  // Um nome por mensagem: com o mesmo nome, a segunda mensagem ficava na janela da primeira.
  const windowName = useRef('');
  if (!windowName.current)
    windowName.current = `${WINDOW_NAME}-${Date.now().toString(36)}-${++windowCount}`;
  const cleanup = useRef<(() => void) | null>(null);
  const closedRef = useRef(onClosed);
  closedRef.current = onClosed;
  // Onde e com que tamanho a janela estava à vista: reaberta, volta igual (ex.: no outro monitor).
  const lastPlace = useRef<Place | null>(null);
  const remember = useCallback((target: Window) => {
    const place = placeOf(target);
    if (place) lastPlace.current = place;
  }, []);

  const teardown = useCallback(
    (closeWindow: boolean) => {
      cleanup.current?.();
      cleanup.current = null;
      const current = popup.current;
      popup.current = null;
      setContainer(null);
      if (current && !current.closed) {
        remember(current);
        if (closeWindow) current.close();
      }
    },
    [remember]
  );

  const open = useCallback(
    (at?: { left: number; top: number }) => {
      if (popup.current && !popup.current.closed) {
        popup.current.focus();
        return true;
      }
      const place: Partial<Place> | null = at ?? lastPlace.current;
      const left = Math.round(place?.left ?? window.screenX + 60);
      const top = Math.round(place?.top ?? window.screenY + 60);
      const width = Math.round(place?.width && place.width >= 400 ? place.width : POPOUT_WIDTH);
      const height = Math.round(
        place?.height && place.height >= 400 ? place.height : POPOUT_HEIGHT
      );
      const next = window.open(
        '',
        windowName.current,
        `popup=yes,width=${width},height=${height},left=${left},top=${top}`
      );
      if (!next) return false;
      next.document.title = 'Nova mensagem';
      next.document.body.style.margin = '0';
      const root = next.document.createElement('div');
      root.style.cssText = 'height:100vh;width:100vw;';
      next.document.body.appendChild(root);
      const stopLook = copyLook(next);

      let ended = false;
      // Janela fechada pela pessoa (no X do sistema).
      const onGone = () => {
        if (ended) return;
        ended = true;
        teardown(false);
        closedRef.current('system');
        bringMainToFront();
      };
      next.addEventListener('pagehide', onGone);
      const poll = window.setInterval(() => (next.closed ? onGone() : remember(next)), 500);
      // A principal recarrega ou fecha: a nova fecha com ela (a mensagem fica guardada na sessão).
      const onMainLeaving = () => next.close();
      window.addEventListener('pagehide', onMainLeaving);

      cleanup.current = () => {
        ended = true;
        stopLook();
        window.clearInterval(poll);
        window.removeEventListener('pagehide', onMainLeaving);
        next.removeEventListener('pagehide', onGone);
      };
      popup.current = next;
      setContainer(root);
      return true;
    },
    [teardown, remember]
  );

  // "Trazer de volta" ou "Minimizar": fecha a janela nova e avisa porquê (sem avisar, a mensagem
  // ficava dada como "noutra janela" e desaparecia). A principal vem para a frente: é lá que a
  // mensagem fica.
  const close = useCallback(
    (reason: Exclude<PopoutClosed, 'system'> = 'back') => {
      teardown(true);
      closedRef.current(reason);
      bringMainToFront();
    },
    [teardown]
  );

  // Passa a janela para a frente. A página não consegue tirar uma janela minimizada da barra de
  // tarefas do Windows (o pedido é ignorado): fecha-a e abre-a de novo, no mesmo sítio e tamanho.
  // Se não abrir, a mensagem fica numa barra em baixo (nunca desaparece).
  const show = useCallback(() => {
    if (popup.current && !popup.current.closed) teardown(true);
    if (open()) return true;
    closedRef.current('minimize');
    return false;
  }, [open, teardown]);

  // Mensagem enviada ou descartada: fecha a janela.
  useEffect(() => {
    if (!active) teardown(true);
  }, [active, teardown]);
  // Saiu do Email (a página desmonta): fecha a janela; a mensagem fica na sessão.
  useEffect(() => () => teardown(true), [teardown]);

  return { container, open, close, show };
};
