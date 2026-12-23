import { describe, expect, it } from 'vitest';
import { createEmployeeSchema, parseDailyHours, updateEmployeeSchema } from '@/lib/schemas';

const messageFor = (data: Record<string, unknown>, field: string) => {
  const result = updateEmployeeSchema.safeParse(data);
  if (result.success) return undefined;
  return result.error.issues.find(issue => issue.path[0] === field)?.message;
};

describe('updateEmployeeSchema — dados fiscais e PRIMAVERA', () => {
  it('aceita os campos vazios (ficam por preencher)', () => {
    const result = updateEmployeeSchema.safeParse({
      nif: '',
      niss: '',
      address: '',
      postal_code: '',
      city: '',
      primavera_company: '',
      primavera_code: '',
      contract_daily_hours: '8',
    });
    expect(result.success).toBe(true);
  });

  it('aceita valores válidos', () => {
    const result = updateEmployeeSchema.safeParse({
      nif: '123456789',
      niss: '12345678901',
      address: 'Rua das Flores, 1',
      postal_code: '1000-123',
      city: 'Lisboa',
      primavera_company: 'REALIZE',
      primavera_code: '034',
      contract_daily_hours: '7,5',
    });
    expect(result.success).toBe(true);
  });

  it('NIF tem de ter 9 dígitos', () => {
    expect(messageFor({ nif: '12345678' }, 'nif')).toBe('O NIF tem de ter 9 dígitos');
    expect(messageFor({ nif: '12345678A' }, 'nif')).toBe('O NIF tem de ter 9 dígitos');
  });

  it('NISS tem de ter 11 dígitos', () => {
    expect(messageFor({ niss: '1234567890' }, 'niss')).toBe(
      'O Nº de Segurança Social tem de ter 11 dígitos'
    );
  });

  it('código postal no formato 0000-000', () => {
    expect(messageFor({ postal_code: '1000123' }, 'postal_code')).toBe(
      'Código postal inválido (formato 0000-000)'
    );
    expect(messageFor({ postal_code: '1000-12' }, 'postal_code')).toBeDefined();
  });

  it('morada até 200 e localidade até 80 caracteres', () => {
    expect(messageFor({ address: 'a'.repeat(201) }, 'address')).toBe(
      'A morada pode ter no máximo 200 caracteres'
    );
    expect(messageFor({ address: 'a'.repeat(200) }, 'address')).toBeUndefined();
    expect(messageFor({ city: 'a'.repeat(81) }, 'city')).toBe(
      'A localidade pode ter no máximo 80 caracteres'
    );
  });

  it('horas por dia: mais de 0 e no máximo 12, obrigatórias', () => {
    const range = 'As horas por dia têm de ser mais de 0 e no máximo 12';
    expect(messageFor({ contract_daily_hours: '0' }, 'contract_daily_hours')).toBe(range);
    expect(messageFor({ contract_daily_hours: '12.5' }, 'contract_daily_hours')).toBe(range);
    expect(messageFor({ contract_daily_hours: 'oito' }, 'contract_daily_hours')).toBe(range);
    expect(messageFor({ contract_daily_hours: '' }, 'contract_daily_hours')).toBe(
      'Indique as horas por dia do contrato'
    );
    expect(messageFor({ contract_daily_hours: '12' }, 'contract_daily_hours')).toBeUndefined();
    expect(messageFor({ contract_daily_hours: '4' }, 'contract_daily_hours')).toBeUndefined();
  });

  it('a criação aplica as mesmas regras', () => {
    const result = createEmployeeSchema.safeParse({
      name: 'Ana Silva',
      email: 'ana@exemplo.pt',
      company_id: '7b0f5a1e-3c2d-4e5f-8a9b-0c1d2e3f4a5b',
      password: 'segredo123',
      confirmPassword: 'segredo123',
      hire_date: '2026-01-05',
      nif: '123',
      contract_daily_hours: '8',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some(issue => issue.path[0] === 'nif')).toBe(true);
  });
});

describe('parseDailyHours', () => {
  it('aceita ponto ou vírgula e até 2 casas decimais', () => {
    expect(parseDailyHours('8')).toBe(8);
    expect(parseDailyHours('7,5')).toBe(7.5);
    expect(parseDailyHours(' 6.25 ')).toBe(6.25);
    expect(parseDailyHours('6.255')).toBeNaN();
    expect(parseDailyHours('')).toBeNaN();
  });
});

describe('updateEmployeeSchema — horas por dia da semana', () => {
  it('aceita vazio (todos os dias iguais) e os 7 dias com folgas a 0', () => {
    expect(messageFor({ contract_weekday_hours: '' }, 'contract_weekday_hours')).toBeUndefined();
    expect(
      messageFor({ contract_weekday_hours: '4;8;4;4;4;0;0' }, 'contract_weekday_hours')
    ).toBeUndefined();
  });

  it('recusa texto inválido, mais de 12 horas e uma semana sem horas', () => {
    expect(messageFor({ contract_weekday_hours: '4;x;4;4;4;0;0' }, 'contract_weekday_hours')).toBe(
      'Indique as horas de cada dia com números (0 nos dias de folga)'
    );
    expect(messageFor({ contract_weekday_hours: '4;13;4;4;4;0;0' }, 'contract_weekday_hours')).toBe(
      'Cada dia pode ter no máximo 12 horas'
    );
    expect(messageFor({ contract_weekday_hours: ';;;;;;' }, 'contract_weekday_hours')).toBe(
      'Indique horas em pelo menos um dia'
    );
  });
});
