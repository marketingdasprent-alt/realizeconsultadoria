import { describe, expect, it } from 'vitest';
import { unreadTotals } from '../useUnreadCounts';

describe('unreadTotals', () => {
  it('o total só conta as caixas com avisos; o allTotal conta todas', () => {
    const accounts = [
      { id: 'minha', notify: true },
      { id: 'marketing', notify: true },
      { id: 'partilhada-silenciada', notify: false },
    ];
    expect(
      unreadTotals(accounts, { minha: 13, marketing: 4, 'partilhada-silenciada': 80 })
    ).toEqual({ total: 17, allTotal: 97 });
  });

  it('caixa sem número (erro ou ainda a carregar) conta zero', () => {
    expect(unreadTotals([{ id: 'a', notify: true }], {})).toEqual({ total: 0, allTotal: 0 });
  });

  it('tudo silenciado: o total fica a zero, mas o allTotal continua a ver o email novo', () => {
    const accounts = [
      { id: 'a', notify: false },
      { id: 'b', notify: false },
    ];
    expect(unreadTotals(accounts, { a: 2, b: 3 })).toEqual({ total: 0, allTotal: 5 });
  });

  it('sem caixas: zero', () => {
    expect(unreadTotals([], { solta: 9 })).toEqual({ total: 0, allTotal: 0 });
  });
});
