import type { QueueFilter, TicketOwner } from '../../lib/supportTickets';

/** As filas do ecrã (a 'all' só existe para procurar um cliente com ?q=). */
export type MainQueue = Exclude<QueueFilter, 'all'>;

export const QUEUES: { key: MainQueue; label: string }[] = [
  { key: 'inbox', label: 'Em aberto' },
  { key: 'done', label: 'Resolvidos' },
];

/** Os tickets em aberto numa só lista, por partes: primeiro o que já é meu. */
export const INBOX_SECTIONS: { owner: TicketOwner; label: string; hint: string }[] = [
  { owner: 'mine', label: 'Comigo', hint: 'Está a tratar destes.' },
  { owner: 'left', label: 'De quem saiu da equipa', hint: 'Passe-os a alguém do departamento.' },
  { owner: 'free', label: 'Sem responsável', hint: 'Quem responder fica com o ticket.' },
];
