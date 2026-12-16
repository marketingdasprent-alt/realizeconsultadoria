import type { QueueFilter } from '../../lib/supportTickets';

/** As filas do suporte, pela ordem em que aparecem. */
export type MainQueue = Extract<
  QueueFilter,
  'meus' | 'unassigned' | 'assigned' | 'done' | 'requested'
>;

export const QUEUES: { key: MainQueue; label: string }[] = [
  { key: 'meus', label: 'Meus' },
  { key: 'unassigned', label: 'Sem responsável' },
  { key: 'assigned', label: 'Atribuídos' },
  { key: 'done', label: 'Resolvidos' },
  // Os pedidos que a própria pessoa abriu (só aparece quando o ecrã sabe quais são).
  { key: 'requested', label: 'Pedidos que fiz' },
];
