import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHECK_EVERY_MS,
  CHECK_ON_RETURN_MS,
  IDLE_MS,
  RELOAD_RETRY_MS,
  reloadWhenIdle,
  watchForSiteUpdates,
} from '../siteUpdate';

const setVisibility = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('versão nova do site com a app aberta', () => {
  it('procura de hora a hora', () => {
    const update = vi.fn(async () => undefined);
    const stop = watchForSiteUpdates({ update } as never);
    vi.advanceTimersByTime(CHECK_EVERY_MS - 1);
    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(update).toHaveBeenCalledTimes(1);
    stop();
  });

  it('ao voltar à janela procura, no máximo 1x a cada 15 min', () => {
    const update = vi.fn(async () => undefined);
    const stop = watchForSiteUpdates({ update } as never);
    setVisibility('visible');
    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(CHECK_ON_RETURN_MS);
    setVisibility('hidden');
    setVisibility('visible');
    expect(update).toHaveBeenCalledTimes(1);
    setVisibility('visible');
    expect(update).toHaveBeenCalledTimes(1);
    stop();
  });

  it('uma falha de rede ao procurar não rebenta a app', async () => {
    const update = vi.fn(async () => {
      throw new Error('offline');
    });
    const stop = watchForSiteUpdates({ update } as never);
    vi.advanceTimersByTime(CHECK_EVERY_MS);
    await Promise.resolve();
    expect(update).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe('recarregar para a versão nova', () => {
  it('sem mensagens a meio, recarrega logo', () => {
    const reload = vi.fn();
    reloadWhenIdle(reload, () => false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('com uma mensagem a meio, espera que a fechem e recarrega uma vez só', () => {
    const reload = vi.fn();
    let writing = true;
    reloadWhenIdle(reload, () => writing);
    reloadWhenIdle(reload, () => writing);
    vi.advanceTimersByTime(RELOAD_RETRY_MS * 3);
    expect(reload).not.toHaveBeenCalled();
    writing = false;
    vi.advanceTimersByTime(RELOAD_RETRY_MS);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RELOAD_RETRY_MS * 3);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('com a janela à frente e alguém a mexer, espera que a deixem parada', () => {
    const stop = watchForSiteUpdates({ update: vi.fn(async () => undefined) } as never);
    const reload = vi.fn();
    setVisibility('visible');
    reloadWhenIdle(reload);
    vi.advanceTimersByTime(90_000);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    vi.advanceTimersByTime(IDLE_MS - RELOAD_RETRY_MS);
    expect(reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(RELOAD_RETRY_MS * 2);
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it('com a janela escondida (na área de notificação), recarrega logo', () => {
    const stop = watchForSiteUpdates({ update: vi.fn(async () => undefined) } as never);
    const reload = vi.fn();
    setVisibility('visible');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    setVisibility('hidden');
    reloadWhenIdle(reload);
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });
});
