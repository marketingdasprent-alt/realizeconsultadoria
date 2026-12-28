import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const historyIndex = (state: unknown): number | null => {
  const index = (state as { idx?: unknown } | null)?.idx;
  return typeof index === 'number' ? index : null;
};

/** Ligação da própria aplicação que ia trocar de página neste separador, ou null. */
const internalTarget = (event: MouseEvent): string | null => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return null;
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (!link?.href || link.hasAttribute('download')) return null;
  if (link.target && link.target !== '_self') return null;
  const url = new URL(link.href);
  return url.origin === window.location.origin ? url.pathname + url.search + url.hash : null;
};

/**
 * Com alterações por guardar, sair da página pede confirmação: ligações, andar para trás e
 * recarregar. O `useBlocker` do router só existe nos «data routers», que a aplicação não usa.
 */
export const useLeaveGuard = (isDirty: boolean) => {
  const navigate = useNavigate();
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const isLeaving = useRef(false);

  const ask = useCallback((action: () => void) => setLeave(() => action), []);

  useEffect(() => {
    if (!isDirty) return;
    const here = historyIndex(window.history.state);
    let isReturning = false;

    const onClick = (event: MouseEvent) => {
      const target = internalTarget(event);
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      ask(() => navigate(target));
    };
    // O endereço já mudou quando o evento chega: volta-se ao sítio antes de perguntar.
    const onPopState = (event: PopStateEvent) => {
      const next = historyIndex(event.state);
      if (isLeaving.current || here === null || next === null) {
        isLeaving.current = false;
        return;
      }
      event.stopImmediatePropagation();
      if (isReturning) {
        isReturning = false;
        return;
      }
      const steps = next - here;
      if (steps === 0) return;
      isReturning = true;
      window.history.go(-steps);
      ask(() => {
        isLeaving.current = true;
        window.history.go(steps);
      });
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();

    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPopState, true);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPopState, true);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [isDirty, navigate, ask]);

  return {
    isAsking: leave !== null,
    ask,
    stay: () => setLeave(null),
    confirm: () => {
      setLeave(null);
      leave?.();
    },
  };
};
