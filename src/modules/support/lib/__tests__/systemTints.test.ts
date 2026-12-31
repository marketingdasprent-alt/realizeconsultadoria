import { describe, expect, it } from 'vitest';
import { systemTints } from '../systemTints';

describe('systemTints', () => {
  it('dá uma cor diferente a cada sistema, seja qual for a ordem da lista', () => {
    const tints = systemTints(['sys1', 'sys7', 'sys3', 'sys13']);
    expect(new Set(tints.values()).size).toBe(4);
    expect(systemTints(['sys13', 'sys3', 'sys7', 'sys1'])).toEqual(tints);
  });

  it('com mais sistemas do que cores, todos continuam a ter cor', () => {
    const ids = Array.from({ length: 15 }, (_, n) => `s${n}`);
    const tints = systemTints(ids);
    expect(ids.every(id => tints.get(id)?.startsWith('bg-'))).toBe(true);
    expect(new Set(tints.values()).size).toBe(6);
  });
});
