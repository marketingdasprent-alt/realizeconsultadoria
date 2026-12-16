import type { QueueFilter } from '../../lib/supportTickets';

/** As filas do suporte, pela ordem em que aparecem. */
export type MainQueue = Extract<
  QueueFilter,
  'meus' | 'unassigned' | 'assigned' | 'done' | 'requested'
>;

export interface QueueInfo {
  key: MainQueue;
  label: string;
  /** Uma frase que diz que tickets são estes (por cima da lista). */
  hint: string;
}

/** Tickets que outras pessoas abriram e que o suporte trata. */
export const TEAM_QUEUES: QueueInfo[] = [
  { key: 'meus', label: 'Comigo', hint: 'Em aberto e entregues a si para tratar.' },
  {
    key: 'unassigned',
    label: 'Sem responsável',
    hint: 'Em aberto e ainda sem ninguém. Quem responder primeiro fica com o ticket.',
  },
  {
    key: 'assigned',
    label: 'Com outros',
    hint: 'Em aberto, já com outra pessoa do suporte a tratar.',
  },
  { key: 'done', label: 'Resolvidos', hint: 'Já tratados, por si ou por outra pessoa.' },
];

/** Os pedidos que a própria pessoa abriu (só aparece quando o ecrã sabe quais são). */
export const OWN_QUEUE: QueueInfo = {
  key: 'requested',
  label: 'Pedidos que fiz',
  hint: 'Os tickets que abriu como colaborador, em aberto e resolvidos.',
};

export const QUEUES: QueueInfo[] = [...TEAM_QUEUES, OWN_QUEUE];
