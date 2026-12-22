// Emails que a pessoa tirou da lista (lixo ou mover) e que o servidor ainda pode devolver: enquanto
// o pedido corre e um pouco depois (a lista guardada no servidor e alguns fornecedores demoram a
// dar pela mudança). Sem isto, ao apagar vários seguidos, a lista que se atualizava a meio trazia
// de volta os que ainda estavam a ir para o lixo.
import type { MailSummary } from '../types';

/** Depois de o servidor confirmar, ainda fica escondido durante este tempo. */
export const REMOVAL_GRACE_MS = 60_000;

type MailRef = Pick<MailSummary, 'accountId' | 'id'>;

interface Hidden {
  /** Até quando fica escondido (Infinity enquanto o pedido corre). */
  until: number;
  /** Lista para onde foi (ex.: 'trash'): aí aparece normalmente. */
  dest: string;
}

const keyOf = (mail: MailRef) => `${mail.accountId}:${mail.id}`;
const hidden = new Map<string, Hidden>();
/** Pedidos de lixo/mover a correr (vários cliques seguidos são vários pedidos). */
let running = 0;
/** Algum email desta série saiu mesmo (então a lista guardada no servidor está desatualizada). */
let removedInBurst = false;
/** A próxima lista vem direta do fornecedor (e corrige a lista guardada no servidor). */
let freshWanted = false;

/** Os emails saem da lista já; `dest` é a lista para onde vão ('trash' ou 'custom:<pasta>'). */
export const startRemoval = (mails: MailRef[], dest: string) => {
  running++;
  for (const mail of mails) hidden.set(keyOf(mail), { until: Infinity, dest });
};

/**
 * O pedido terminou. Os que falharam voltam a aparecer; os outros ficam escondidos mais um pouco.
 * Devolve true quando a série de pedidos acabou e algum email saiu: é altura de atualizar a lista.
 */
export const finishRemoval = (mails: MailRef[], failed: MailRef[], now = Date.now()): boolean => {
  const back = new Set(failed.map(keyOf));
  for (const mail of mails) {
    const key = keyOf(mail);
    const entry = hidden.get(key);
    if (back.has(key)) hidden.delete(key);
    else {
      removedInBurst = true;
      if (entry) entry.until = now + REMOVAL_GRACE_MS;
    }
  }
  running = Math.max(0, running - 1);
  if (running > 0 || !removedInBurst) return false;
  removedInBurst = false;
  freshWanted = true;
  return true;
};

/** Ainda há pedidos de lixo/mover a correr (os números de não lidos esperam por eles). */
export const removalsRunning = () => running > 0;

/** A lista que chegou do servidor, sem os emails que acabaram de sair dela. */
export const withoutRemoved = <T extends MailRef>(
  messages: T[],
  listKey: string,
  now = Date.now()
): T[] => {
  if (!hidden.size) return messages;
  for (const [key, entry] of hidden) if (entry.until <= now) hidden.delete(key);
  return messages.filter(mail => {
    const entry = hidden.get(keyOf(mail));
    return !entry || entry.dest === listKey;
  });
};

/** true uma vez depois de uma série de lixo/mover: o próximo pedido da lista vai ao fornecedor. */
export const takeFreshAfterRemoval = () => {
  const wanted = freshWanted;
  freshWanted = false;
  return wanted;
};

/** Só para os testes. */
export const resetRemovals = () => {
  hidden.clear();
  running = 0;
  removedInBurst = false;
  freshWanted = false;
};
