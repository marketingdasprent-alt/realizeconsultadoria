import { describe, expect, it } from 'vitest';
import { usageWarning } from '../lib/usage';

describe('Aviso ao apagar um departamento ou uma função', () => {
  it('diz quantas fichas têm o nome', () => {
    expect(usageWarning(1)).toMatch(/^1 pessoa tem este nome/);
    expect(usageWarning(4)).toMatch(/^4 pessoas têm este nome/);
    expect(usageWarning(0)).toBe('Deixa de aparecer para escolher nas fichas.');
  });

  it('sem contagem, não afirma que ninguém o usa', () => {
    expect(usageWarning(null)).toMatch(/^Não foi possível confirmar/);
  });
});
