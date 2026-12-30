import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { retryDelayMs } from './retry';

/** Ao voltar ao ecrã, no máximo uma ida à BD por este intervalo. */
const RESYNC_GAP_MS = 15_000;

/** Quantas ligações já se abriram nesta página (torna único o nome de cada canal). */
let connections = 0;

interface LiveChannelOptions {
  name: string;
  /** Junta ao canal as alterações da BD a ouvir (chamado de novo em cada ligação). */
  listen: (channel: RealtimeChannel) => RealtimeChannel;
  /**
   * O tempo real esteve em baixo (ecrã bloqueado, rede, servidor lento) ou a app voltou ao
   * ecrã: o que chegou entretanto não vem pelo canal (não há repetição), tem de se ir buscar.
   */
  onResync: () => void;
}

/**
 * Canal de tempo real que não morre calado. O servidor pode fechá-lo com a BD lenta e o telemóvel
 * suspende o websocket: volta a ligar-se sozinho com espera crescente e, sempre que fica outra
 * vez ligado ou a app volta a estar visível, pede o que se perdeu (onResync).
 * Devolve a função que o desliga.
 */
export const openLiveChannel = ({ name, listen, onResync }: LiveChannelOptions): (() => void) => {
  let channel: RealtimeChannel | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;
  let lostSinceConnected = false;
  let lastResync = 0;
  let stopped = false;

  const resync = (force = false) => {
    const now = Date.now();
    if (!force && now - lastResync < RESYNC_GAP_MS) return;
    lastResync = now;
    onResync();
  };

  const scheduleReconnect = () => {
    if (stopped || retryTimer) return;
    lostSinceConnected = true;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      connect();
    }, retryDelayMs(attempt));
    attempt += 1;
  };

  const connect = () => {
    if (stopped) return;
    const old = channel;
    // Nome novo em cada ligação: com o mesmo nome o cliente devolvia o canal antigo, ainda a sair,
    // que já não volta a ligar.
    const current = listen(supabase.channel(`${name}:${++connections}`));
    channel = current;
    current.subscribe(status => {
      // Avisos do canal antigo (ao ser removido) não contam.
      if (stopped || channel !== current) return;
      if (status === 'SUBSCRIBED') {
        // O cliente também se religa sozinho: a nossa tentativa pendente já não é precisa.
        clearTimeout(retryTimer);
        retryTimer = undefined;
        attempt = 0;
        // Houve uma falha antes de ligar: buscar o que passou entretanto.
        if (lostSinceConnected) resync(true);
        lostSinceConnected = false;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        scheduleReconnect();
      }
    });
    if (old) void supabase.removeChannel(old);
  };

  // Voltar ao ecrã (ou à rede): o websocket pode ter estado suspenso sem dar erro.
  const onBack = () => {
    if (document.visibilityState !== 'visible') return;
    resync();
    if (channel?.state !== 'joined' && channel?.state !== 'joining') scheduleReconnect();
  };

  connect();
  document.addEventListener('visibilitychange', onBack);
  window.addEventListener('online', onBack);
  window.addEventListener('pageshow', onBack);
  return () => {
    stopped = true;
    clearTimeout(retryTimer);
    document.removeEventListener('visibilitychange', onBack);
    window.removeEventListener('online', onBack);
    window.removeEventListener('pageshow', onBack);
    if (channel) void supabase.removeChannel(channel);
  };
};
