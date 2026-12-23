import { describe, expect, it } from 'vitest';
import { buildPrimaveraDetails, formatPostalCode } from '../employeeDetails';

const FULL = {
  nif: '123456789',
  niss: '12345678901',
  address: ' Rua A ',
  postal_code: '1000-123',
  city: 'Lisboa',
  primavera_company: 'REALIZE',
  primavera_code: '034',
  contract_daily_hours: '7,5',
};

describe('buildPrimaveraDetails', () => {
  it('ao criar envia todos os campos (vazios = null; horas como número)', () => {
    expect(buildPrimaveraDetails({ ...FULL, nif: '', city: '' }, 'create')).toEqual({
      nif: null,
      niss: '12345678901',
      address: 'Rua A',
      postal_code: '1000-123',
      city: null,
      primavera_company: 'REALIZE',
      primavera_code: '034',
      contract_daily_hours: 7.5,
    });
  });

  it('ao criar sem horas usa 8', () => {
    expect(buildPrimaveraDetails({}, 'create').contract_daily_hours).toBe(8);
  });

  it('em edição só envia os campos mudados (os outros nunca são reescritos)', () => {
    expect(buildPrimaveraDetails(FULL, 'edit', {})).toEqual({});
    expect(buildPrimaveraDetails(FULL, 'edit', { primavera_code: true })).toEqual({
      primavera_code: '034',
    });
  });

  it('em edição um campo limpo pelo utilizador grava null', () => {
    expect(buildPrimaveraDetails({ ...FULL, niss: '' }, 'edit', { niss: true })).toEqual({
      niss: null,
    });
  });
});

describe('formatPostalCode', () => {
  it('aplica a máscara 0000-000', () => {
    expect(formatPostalCode('1000')).toBe('1000');
    expect(formatPostalCode('10001')).toBe('1000-1');
    expect(formatPostalCode('1000123')).toBe('1000-123');
    expect(formatPostalCode('1000-1234')).toBe('1000-123');
    expect(formatPostalCode('ab12')).toBe('12');
  });
});

describe('buildPrimaveraDetails — horas por dia da semana', () => {
  it('grava os 7 dias como números (vírgula ou ponto)', () => {
    const details = buildPrimaveraDetails(
      { ...FULL, contract_weekday_hours: '4;8;4;4;4,5;0;0' },
      'edit',
      { contract_weekday_hours: true }
    );
    expect(details).toEqual({ contract_weekday_hours: [4, 8, 4, 4, 4.5, 0, 0] });
  });

  it('desligar em edição grava null; ao criar sem horas não envia o campo', () => {
    expect(
      buildPrimaveraDetails({ ...FULL, contract_weekday_hours: '' }, 'edit', {
        contract_weekday_hours: true,
      })
    ).toEqual({ contract_weekday_hours: null });
    expect(
      buildPrimaveraDetails({ ...FULL, contract_weekday_hours: '' }, 'create')
    ).not.toHaveProperty('contract_weekday_hours');
  });
});
