import { beforeEach, describe, expect, it, vi } from 'vitest';

type Result = { data: unknown; error: unknown };
const state: { result: Result } = { result: { data: [], error: null } };

// Cadeia do PostgREST: cada método devolve a própria consulta, que se pode esperar (await).
const query = {
  select: vi.fn(),
  eq: vi.fn(),
  neq: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
  then: (resolve: (value: Result) => unknown) => Promise.resolve(state.result).then(resolve),
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(() => query) },
}));

import { supabase } from '@/integrations/supabase/client';
import {
  isPrimaveraCodeConflict,
  primaveraService,
  PRIMAVERA_CODE_TAKEN_MESSAGE,
} from '../primaveraService';

describe('primaveraService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const method of ['select', 'eq', 'neq', 'order', 'limit'] as const)
      query[method].mockReturnValue(query);
  });

  it('lê só as entidades ativas, por nome', async () => {
    state.result = { data: [{ code: 'REALIZE', name: 'Realize Consultadoria, Lda' }], error: null };
    const { data, error } = await primaveraService.getActiveCompanies();
    expect(supabase.from).toHaveBeenCalledWith('primavera_companies');
    expect(query.select).toHaveBeenCalledWith('code, name');
    expect(query.eq).toHaveBeenCalledWith('active', true);
    expect(query.order).toHaveBeenCalledWith('name');
    expect(error).toBeNull();
    expect(data).toEqual([{ code: 'REALIZE', name: 'Realize Consultadoria, Lda' }]);
  });

  it('devolve o erro em vez de o lançar', async () => {
    state.result = { data: null, error: { message: 'falhou' } };
    const { data, error } = await primaveraService.getActiveCompanies();
    expect(data).toBeNull();
    expect(error).toEqual({ message: 'falhou' });
  });

  it('isCodeTaken procura o código na mesma entidade patronal', async () => {
    state.result = { data: [{ id: 'e1' }], error: null };
    const { data } = await primaveraService.isCodeTaken('REALIZE', '034');
    expect(query.eq).toHaveBeenCalledWith('primavera_company', 'REALIZE');
    expect(query.eq).toHaveBeenCalledWith('primavera_code', '034');
    expect(data).toBe(true);
  });

  it('isCodeTaken: sem ninguém com o código → false', async () => {
    state.result = { data: [], error: null };
    expect((await primaveraService.isCodeTaken('PROP', '001')).data).toBe(false);
  });
});

describe('isPrimaveraCodeConflict', () => {
  it('reconhece o índice de unicidade e o 23505 do código', () => {
    expect(
      isPrimaveraCodeConflict({
        code: '23505',
        message:
          'duplicate key value violates unique constraint "employees_primavera_company_code_uq"',
      })
    ).toBe(true);
    expect(
      isPrimaveraCodeConflict({
        code: '23505',
        message: 'duplicate key',
        details: 'Key (primavera_company, primavera_code)=(REALIZE, 034) already exists.',
      })
    ).toBe(true);
  });

  it('não confunde outros erros', () => {
    expect(isPrimaveraCodeConflict({ code: '23505', message: 'employees_email_key' })).toBe(false);
    expect(isPrimaveraCodeConflict(new Error('rede'))).toBe(false);
    expect(isPrimaveraCodeConflict(null)).toBe(false);
  });

  it('a mensagem para o utilizador está em pt-PT', () => {
    expect(PRIMAVERA_CODE_TAKEN_MESSAGE).toBe(
      'Já existe um colaborador com este código nesta empresa PRIMAVERA'
    );
  });
});
