import type { QueueFilter } from '../../lib/supportTickets';

/** As quatro filas do suporte, pela ordem em que aparecem. */
export type MainQueue = Extract<QueueFilter, 'meus' | 'unassigned' | 'assigned' | 'done'>;

export const QUEUES: { key: MainQueue; label: string }[] = [
  { key: 'meus', label: 'Meus' },
  { key: 'unassigned', label: 'Sem responsável' },
  { key: 'assigned', label: 'Atribuídos' },
  { key: 'done', label: 'Resolvidos' },
];
