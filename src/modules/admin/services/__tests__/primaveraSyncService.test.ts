import { beforeEach, describe, expect, it, vi } from 'vitest';

type Result = { data: unknown; error: unknown; count?: number | null };
const state: { result: Result } = { result: { data: [], error: null } };

// Cadeia do PostgREST: cada método devolve a própria consulta, que se pode esperar (await).
const query = {
  select: vi.fn(),
  eq: vi.fn(),
  in: vi.fn(),
  order: vi.fn(),
  update: vi.fn(),
  then: (resolve: (value: Result) => unknown) => Promise.resolve(state.result).then(resolve),
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => query),
    auth: { getSession: vi.fn() },
  },
}));

import { supabase } from '@/integrations/supabase/client';
import { primaveraSyncService } from '../primaveraSyncService';

const ROW = {
  id: 7,
  work_date: '2026-11-03',
  tipo: 'dia',
  estado: 'pendente_rh',
  mensagem: 'Mês já processado',
  tratado: false,
  tratado_em: null,
  employees: { name: 'Ana Silva' },
};

describe('primaveraSyncService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const method of ['select', 'eq', 'in', 'order', 'update'] as const)
      query[method].mockReturnValue(query);
  });

  it('por omissão: só produção, só pendentes/erros por tratar, por dia', async () => {
    state.result = { data: [ROW], error: null };
    const { data, error } = await primaveraSyncService.list({
      showTreated: false,
      showOk: false,
      companyIds: null,
    });
    expect(supabase.from).toHaveBeenCalledWith('primavera_sync');
    expect(query.eq).toHaveBeenCalledWith('ambiente', 'producao');
    expect(query.in).toHaveBeenCalledWith('estado', ['pendente_rh', 'erro']);
    expect(query.eq).toHaveBeenCalledWith('tratado', false);
    expect(query.order).toHaveBeenCalledWith('work_date', { ascending: true, nullsFirst: false });
    expect(error).toBeNull();
    expect(data).toEqual([
      {
        id: 7,
        employeeName: 'Ana Silva',
        workDate: '2026-11-03',
        tipo: 'dia',
        estado: 'pendente_rh',
        mensagem: 'Mês já processado',
        tratado: false,
        tratadoEm: null,
      },
    ]);
  });

  it('com os filtros: inclui tratados e os certos (ok), sempre só produção', async () => {
    state.result = { data: [], error: null };
    await primaveraSyncService.list({ showTreated: true, showOk: true, companyIds: ['c1'] });
    expect(query.eq).toHaveBeenCalledWith('ambiente', 'producao');
    expect(query.eq).not.toHaveBeenCalledWith('tratado', false);
    expect(query.in).toHaveBeenCalledWith('estado', ['pendente_rh', 'erro', 'ok']);
    expect(query.in).toHaveBeenCalledWith('company_id', ['c1']);
  });

  it('tipo colaborador não tem dia', async () => {
    state.result = {
      data: [{ ...ROW, tipo: 'colaborador', work_date: '2026-11-01' }],
      error: null,
    };
    const { data } = await primaveraSyncService.list({
      showTreated: false,
      showOk: false,
      companyIds: null,
    });
    expect(data[0].workDate).toBeNull();
  });

  it('o contador conta só os pendentes por tratar de produção', async () => {
    state.result = { data: null, error: null, count: 4 };
    const { data } = await primaveraSyncService.countPending(null);
    expect(query.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
    expect(query.eq).toHaveBeenCalledWith('ambiente', 'producao');
    expect(query.in).toHaveBeenCalledWith('estado', ['pendente_rh', 'erro']);
    expect(query.eq).toHaveBeenCalledWith('tratado', false);
    expect(data).toBe(4);
  });

  it('empresa escolhida sem empresas: não pergunta à base', async () => {
    expect((await primaveraSyncService.countPending([])).data).toBe(0);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('marcar como tratado só envia tratado, tratado_por e tratado_em', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    } as never);
    state.result = { data: [{ id: 7 }], error: null };
    const { error } = await primaveraSyncService.markTreated(7);
    expect(error).toBeNull();
    const payload = query.update.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(['tratado', 'tratado_em', 'tratado_por']);
    expect(payload).toMatchObject({ tratado: true, tratado_por: 'u1' });
    expect(query.eq).toHaveBeenCalledWith('id', 7);
  });

  it('sem linha alterada (sem permissão) devolve erro', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
      data: { session: { user: { id: 'u1' } } },
      error: null,
    } as never);
    state.result = { data: [], error: null };
    const { error } = await primaveraSyncService.markTreated(7);
    expect(error?.message).toBe('Sem permissão para alterar esta linha.');
  });
});
