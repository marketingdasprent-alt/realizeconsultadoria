import { afterEach, describe, expect, it } from 'vitest';
import {
  isTicketOnScreen,
  keepActionable,
  noticeHeadline,
  noticeSide,
  noticeTicketId,
  totalUnread,
  unreadByTicket,
  type TicketNotice,
} from '../ticketNotices';

const notice = (link: string | null, read_at: string | null = null): TicketNotice => ({
  id: Math.random().toString(36),
  title: 'Nova resposta num ticket',
  body: 'Assunto',
  link,
  actor_id: null,
  read_at,
});

describe('avisos de tickets', () => {
  it('sabe de que ticket e de que lado é cada aviso', () => {
    expect(noticeTicketId('/colaborador/suporte-equipa?t=a')).toBe('a');
    expect(noticeTicketId('/?suporte=b')).toBe('b');
    expect(noticeTicketId(null)).toBeNull();
    expect(noticeTicketId('http://[')).toBeNull();
    expect(noticeSide('/colaborador/suporte-equipa?t=a')).toBe('desk');
    expect(noticeSide('/admin/suporte?t=a')).toBe('desk');
    expect(noticeSide('/colaborador/tickets?t=a')).toBe('own');
    expect(noticeSide('/?suporte=b')).toBe('own');
  });

  it('conta por ticket só o que está por ler e é do lado pedido', () => {
    const counts = unreadByTicket(
      [
        notice('/admin/suporte?t=a'),
        notice('/colaborador/suporte-equipa?t=a'),
        notice('/admin/suporte?t=b', '2026-12-30'),
        notice('/colaborador/tickets?t=c'),
        notice(null),
      ],
      'desk'
    );
    expect([...counts]).toEqual([['a', 2]]);
    expect(totalUnread(counts)).toBe(2);
  });

  it('na fila só fica o que espera resposta e é meu ou de ninguém', () => {
    const counts = new Map([
      ['meu', 1],
      ['livre', 2],
      ['colega', 3],
      ['respondido', 4],
      ['fora', 5],
    ]);
    const tickets = [
      { id: 'meu', assignee_user_id: 'eu' },
      { id: 'livre', assignee_user_id: null },
      { id: 'colega', assignee_user_id: 'outro' },
      { id: 'respondido', assignee_user_id: null },
      { id: 'sem-aviso', assignee_user_id: null },
    ];
    const kept = keepActionable(counts, tickets, ['eu'], t => t.id !== 'respondido');
    expect([...kept]).toEqual([
      ['meu', 1],
      ['livre', 2],
    ]);
  });

  it('diz quem fez o quê, ou fica com o título da BD', () => {
    expect(noticeHeadline('Novo ticket de suporte', 'Ana')).toBe('Ana abriu um ticket');
    expect(noticeHeadline('Nova resposta num ticket', 'Ana')).toBe('Ana respondeu ao ticket');
    expect(noticeHeadline('Nova resposta do suporte', 'Ana')).toBe('Ana respondeu ao seu pedido');
    expect(noticeHeadline('Ticket resolvido', 'Ana')).toBe('Ticket resolvido');
    expect(noticeHeadline('Nova resposta num ticket', null)).toBe('Nova resposta num ticket');
  });
});

describe('isTicketOnScreen', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));
  it('só quando o ticket é o que está aberto no endereço', () => {
    window.history.replaceState(null, '', '/admin/suporte?t=a');
    expect(isTicketOnScreen('a')).toBe(true);
    expect(isTicketOnScreen('b')).toBe(false);
    expect(isTicketOnScreen(null)).toBe(false);
  });
});
