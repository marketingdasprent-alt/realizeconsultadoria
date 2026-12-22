import { beforeEach, describe, expect, it } from 'vitest';
import {
  REMOVAL_GRACE_MS,
  finishRemoval,
  removalsRunning,
  resetRemovals,
  startRemoval,
  takeFreshAfterRemoval,
  withoutRemoved,
} from '../pendingRemovals';

const mail = (id: string, accountId = 'a1') => ({ id, accountId });
const ids = (list: { id: string }[]) => list.map(m => m.id);

beforeEach(resetRemovals);

describe('Emails tirados da lista (lixo, mover)', () => {
  it('enquanto o pedido corre, a lista que chega do servidor não os traz de volta', () => {
    startRemoval([mail('1'), mail('2')], 'trash');
    expect(ids(withoutRemoved([mail('1'), mail('2'), mail('3')], 'inbox'))).toEqual(['3']);
    expect(removalsRunning()).toBe(true);
  });

  it('na lista para onde foram (o Lixo) aparecem normalmente', () => {
    startRemoval([mail('1')], 'trash');
    expect(ids(withoutRemoved([mail('1')], 'trash'))).toEqual(['1']);
  });

  it('o mesmo id noutra caixa não é afetado', () => {
    startRemoval([mail('1', 'a1')], 'trash');
    expect(withoutRemoved([mail('1', 'a2')], 'inbox')).toHaveLength(1);
  });

  it('confirmado: fica escondido mais 1 minuto e depois a lista do servidor manda', () => {
    startRemoval([mail('1')], 'trash');
    finishRemoval([mail('1')], [], 1_000);
    expect(withoutRemoved([mail('1')], 'inbox', 1_000 + REMOVAL_GRACE_MS - 1)).toHaveLength(0);
    expect(withoutRemoved([mail('1')], 'inbox', 1_000 + REMOVAL_GRACE_MS)).toHaveLength(1);
  });

  it('falhou: volta logo a aparecer', () => {
    startRemoval([mail('1'), mail('2')], 'trash');
    finishRemoval([mail('1'), mail('2')], [mail('2')]);
    expect(ids(withoutRemoved([mail('1'), mail('2')], 'inbox'))).toEqual(['2']);
  });

  it('vários cliques seguidos: só no fim da série pede a lista direta ao fornecedor', () => {
    startRemoval([mail('1')], 'trash');
    startRemoval([mail('2')], 'trash');
    startRemoval([mail('3')], 'custom:pasta');
    expect(finishRemoval([mail('2')], [])).toBe(false);
    expect(finishRemoval([mail('1')], [])).toBe(false);
    expect(takeFreshAfterRemoval()).toBe(false);
    expect(removalsRunning()).toBe(true);
    expect(finishRemoval([mail('3')], [])).toBe(true);
    expect(removalsRunning()).toBe(false);
    expect(takeFreshAfterRemoval()).toBe(true);
    // Só uma vez
    expect(takeFreshAfterRemoval()).toBe(false);
  });

  it('série em que tudo falhou: não pede lista direta (nada mudou no servidor)', () => {
    startRemoval([mail('1')], 'trash');
    expect(finishRemoval([mail('1')], [mail('1')])).toBe(false);
    expect(takeFreshAfterRemoval()).toBe(false);
  });

  it('sem nada escondido devolve a própria lista', () => {
    const list = [mail('1')];
    expect(withoutRemoved(list, 'inbox')).toBe(list);
  });
});
