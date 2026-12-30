import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { created, removeChannel } = vi.hoisted(() => ({
  created: [] as { state: string; status?: (s: string) => void }[],
  removeChannel: vi.fn(async () => 'ok'),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: vi.fn(() => {
      const channel = {
        state: 'joining',
        status: undefined as ((s: string) => void) | undefined,
        subscribe: (cb: (s: string) => void) => {
          channel.status = cb;
          return channel;
        },
      };
      created.push(channel);
      return channel;
    }),
    removeChannel,
  },
}));

import { supabase } from '@/integrations/supabase/client';
import { openLiveChannel } from '../liveChannel';

const flush = () => vi.advanceTimersByTimeAsync(0);
const start = () => {
  const onResync = vi.fn();
  const listen = vi.fn(c => c);
  return { onResync, listen, stop: openLiveChannel({ name: 'x', listen, onResync }) };
};

describe('openLiveChannel', () => {
  beforeEach(() => {
    created.length = 0;
    removeChannel.mockClear();
    vi.useFakeTimers({ now: 1_000_000 });
  });
  afterEach(() => vi.useRealTimers());

  it('volta a ligar-se depois de cair e pede o que se perdeu', async () => {
    const { onResync, listen, stop } = start();
    await flush();
    created[0].status?.('SUBSCRIBED');
    expect(onResync).not.toHaveBeenCalled();
    created[0].status?.('CHANNEL_ERROR');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(created).toHaveLength(2);
    expect(listen).toHaveBeenCalledTimes(2);
    created[1].status?.('SUBSCRIBED');
    expect(onResync).toHaveBeenCalledTimes(1);
    stop();
  });

  it('se a primeira ligação falhar, também pede o que passou entretanto', async () => {
    const { onResync, stop } = start();
    created[0].status?.('TIMED_OUT');
    await vi.advanceTimersByTimeAsync(30_000);
    created[1].status?.('SUBSCRIBED');
    expect(onResync).toHaveBeenCalledTimes(1);
    stop();
  });

  it('se o cliente se religar sozinho, fica nesse canal', async () => {
    const { onResync, stop } = start();
    created[0].status?.('SUBSCRIBED');
    created[0].status?.('CHANNEL_ERROR');
    created[0].status?.('SUBSCRIBED');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(created).toHaveLength(1);
    expect(onResync).toHaveBeenCalledTimes(1);
    stop();
  });

  it('fechar e abrir logo a seguir nunca reutiliza o nome do canal que ainda está a sair', () => {
    start().stop();
    start().stop();
    const names = vi.mocked(supabase.channel).mock.calls.map(([name]) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('ao voltar ao ecrã pede o que falta, no máximo uma vez a cada 15 segundos', async () => {
    const { onResync, stop } = start();
    await flush();
    created[0].state = 'joined';
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('online'));
    expect(onResync).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + 16_000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onResync).toHaveBeenCalledTimes(2);
    expect(created).toHaveLength(1);
    stop();
  });

  it('desligado, já não volta a ligar nem a pedir nada', async () => {
    const { onResync, stop } = start();
    await flush();
    created[0].status?.('CLOSED');
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(created).toHaveLength(1);
    expect(onResync).not.toHaveBeenCalled();
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });
});
