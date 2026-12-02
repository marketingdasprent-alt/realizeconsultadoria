import { describe, expect, it } from 'vitest';
import { getCountryOptions, isListedCountry } from '../countries';

describe('lista de países', () => {
  const { featured, others } = getCountryOptions();
  const all = [...featured, ...others];

  it('põe primeiro os países de língua portuguesa, pela ordem de uso', () => {
    expect(featured).toEqual([
      'Portugal',
      'Brasil',
      'Moçambique',
      'Angola',
      'Cabo Verde',
      'Guiné-Bissau',
      'São Tomé e Príncipe',
      'Timor-Leste',
    ]);
  });

  it('traz os nomes em português de Portugal', () => {
    expect(all).toEqual(expect.arrayContaining(['Roménia', 'Itália', 'Alemanha', 'Espanha']));
    expect(all).not.toContain('Romania');
  });

  it('não repete países nem põe os destacados na lista geral', () => {
    expect(new Set(all).size).toBe(all.length);
    expect(others).not.toContain('Portugal');
  });

  it('a lista geral está por ordem alfabética (Á depois de A, antes de B)', () => {
    expect(others.indexOf('Alemanha')).toBeLessThan(others.indexOf('Andorra'));
    expect(others.indexOf('Costa do Marfim')).toBeLessThan(others.indexOf('Costa Rica'));
    expect(others.indexOf('Estónia')).toBeLessThan(others.indexOf('Etiópia'));
  });

  it('tem os 241 países e territórios (nenhum perdido em silêncio)', () => {
    expect(all).toHaveLength(241);
  });

  it('usa nomes correntes, iguais em qualquer navegador, onde o do navegador sai estranho', () => {
    expect(all).toEqual(
      expect.arrayContaining([
        'Costa do Marfim',
        'Mianmar',
        'Hong Kong',
        'Macau',
        'Palestina',
        'Estónia',
        'Quénia',
        'Bangladeche',
      ])
    );
    // Só ficam parênteses onde servem para distinguir territórios com o mesmo nome.
    expect(all.filter(name => /[’()]|RAE/.test(name)).sort()).toEqual([
      'Ilhas dos Cocos (Keeling)',
      'São Martinho (França)',
      'São Martinho (Países Baixos)',
    ]);
  });
});

describe('isListedCountry', () => {
  it('reconhece um país da lista sem olhar a maiúsculas nem a acentos', () => {
    expect(isListedCountry('Portugal')).toBe(true);
    expect(isListedCountry('MOÇAMBIQUE')).toBe(true);
    expect(isListedCountry('mocambique')).toBe(true);
    expect(isListedCountry('  Brasil ')).toBe(true);
  });

  it('não reconhece valores antigos escritos à mão (adjetivos, erros)', () => {
    expect(isListedCountry('PORTUGUESA')).toBe(false);
    expect(isListedCountry('Brasileiro')).toBe(false);
    expect(isListedCountry('Roména')).toBe(false);
    expect(isListedCountry('')).toBe(false);
  });
});
