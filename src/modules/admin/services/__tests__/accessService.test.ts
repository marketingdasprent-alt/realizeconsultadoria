import { describe, it, expect, beforeEach, vi } from 'vitest';
import { accessService } from '../accessService';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import { supabase } from '@/integrations/supabase/client';

interface QueryResult {
  data: unknown;
  error: { code?: string; message: string } | null;
  status: number;
}

const ok = (data: unknown): QueryResult => ({ data, error: null, status: 200 });
// Resposta do PostgREST enquanto ainda não leu o esquema (depois de reiniciar a BD).
const schemaNotLoaded: QueryResult = {
  data: null,
  error: { code: 'PGRST002', message: 'Could not query the database for the schema cache.' },
  status: 503,
};

/** Simula `from(tabela).select().eq().maybeSingle()` com uma resposta por tabela. */
const mockTables = (results: Record<string, QueryResult>) => {
  vi.mocked(supabase.from).mockImplementation(((table: string) => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      order: vi.fn(() => builder),
      limit: vi.fn(() => builder),
      maybeSingle: vi.fn(() => Promise.resolve(results[table])),
    };
    return builder;
  }) as unknown as typeof supabase.from);
};

const mockRpc = (result: QueryResult) => {
  vi.mocked(supabase.rpc).mockResolvedValue(result as never);
};

const tablesQueried = () => vi.mocked(supabase.from).mock.calls.map(([table]) => table);

describe('accessService.getUserRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('devolve o papel da tabela user_roles sem mais pedidos', async () => {
    mockTables({ user_roles: ok({ role: 'admin' }) });

    const result = await accessService.getUserRole('user-1');

    expect(result).toEqual({ data: 'admin', error: null });
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(tablesQueried()).toEqual(['user_roles']);
  });

  it('reconhece o admin pelos grupos', async () => {
    mockTables({ user_roles: ok(null) });
    mockRpc(ok([{ permission: 'employees' }]));

    const result = await accessService.getUserRole('user-1');

    expect(result).toEqual({ data: 'admin', error: null });
    expect(tablesQueried()).toEqual(['user_roles']);
  });

  it('reconhece o colaborador pela tabela employees', async () => {
    mockTables({ user_roles: ok(null), employees: ok({ id: 'emp-1' }) });
    mockRpc(ok([]));

    const result = await accessService.getUserRole('user-1');

    expect(result).toEqual({ data: 'employee', error: null });
  });

  it('na área do colaborador, quem é colaborador e admin entra como colaborador', async () => {
    mockTables({ user_roles: ok({ role: 'admin' }), employees: ok({ id: 'emp-1' }) });

    const result = await accessService.getUserRole('user-1', { preferEmployee: true });

    expect(result).toEqual({ data: 'employee', error: null });
    expect(tablesQueried()).toEqual(['employees']);
  });

  it('na área do colaborador, um admin sem ficha continua admin', async () => {
    mockTables({ user_roles: ok({ role: 'admin' }), employees: ok(null) });

    const result = await accessService.getUserRole('user-1', { preferEmployee: true });

    expect(result).toEqual({ data: 'admin', error: null });
    expect(tablesQueried()).toEqual(['employees', 'user_roles']);
  });

  it('conta sem papel → data null e sem erro', async () => {
    mockTables({ user_roles: ok(null), employees: ok(null) });
    mockRpc(ok([]));

    const result = await accessService.getUserRole('user-1');

    expect(result).toEqual({ data: null, error: null });
  });

  it('503 (PGRST002) devolve erro e pára logo no primeiro pedido', async () => {
    mockTables({ user_roles: schemaNotLoaded, employees: ok({ id: 'emp-1' }) });
    mockRpc(ok([]));

    const result = await accessService.getUserRole('user-1');

    expect(result.data).toBeNull();
    expect(result.error).toEqual(schemaNotLoaded.error);
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(tablesQueried()).toEqual(['user_roles']);
  });

  it('503 nos grupos devolve erro sem perguntar à tabela employees', async () => {
    mockTables({ user_roles: ok(null), employees: ok({ id: 'emp-1' }) });
    mockRpc(schemaNotLoaded);

    const result = await accessService.getUserRole('user-1');

    expect(result.error).toEqual(schemaNotLoaded.error);
    expect(tablesQueried()).toEqual(['user_roles']);
  });

  it('503 na tabela employees devolve erro (não é "sem papel")', async () => {
    mockTables({ user_roles: ok(null), employees: schemaNotLoaded });
    mockRpc(ok([]));

    const result = await accessService.getUserRole('user-1');

    expect(result.data).toBeNull();
    expect(result.error).toEqual(schemaNotLoaded.error);
  });

  it('sem rede (status 0) devolve erro', async () => {
    const offline: QueryResult = {
      data: null,
      error: { code: '', message: 'TypeError: Failed to fetch' },
      status: 0,
    };
    mockTables({ user_roles: offline });

    const result = await accessService.getUserRole('user-1');

    expect(result.error).toEqual(offline.error);
  });

  it('erro permanente nos grupos (ex.: função em falta) continua para employees', async () => {
    mockTables({ user_roles: ok(null), employees: ok({ id: 'emp-1' }) });
    mockRpc({ data: null, error: { code: 'PGRST202', message: 'not found' }, status: 404 });

    const result = await accessService.getUserRole('user-1');

    expect(result).toEqual({ data: 'employee', error: null });
  });

  describe('colaborador promovido a administrador (só tem o papel employee)', () => {
    /** Uma resposta por função RPC: permissões de grupo e empresas que a pessoa administra. */
    const mockRpcByName = (results: Record<string, QueryResult>) => {
      vi.mocked(supabase.rpc).mockImplementation(((fn: string) =>
        Promise.resolve(results[fn] ?? ok([]))) as unknown as typeof supabase.rpc);
    };

    it('administrador de uma empresa entra como admin, apesar da linha employee', async () => {
      mockTables({ user_roles: ok({ role: 'employee' }), employees: ok({ id: 'emp-1' }) });
      mockRpcByName({ get_admin_permissions: ok([]), rz_my_admin_company_ids: ok(['company-1']) });

      const result = await accessService.getUserRole('user-1');

      expect(result).toEqual({ data: 'admin', error: null });
    });

    it('super admin (módulos em get_admin_permissions) entra como admin', async () => {
      mockTables({ user_roles: ok({ role: 'employee' }), employees: ok({ id: 'emp-1' }) });
      mockRpcByName({
        get_admin_permissions: ok([{ module_key: 'companies' }]),
        rz_my_admin_company_ids: ok([]),
      });

      const result = await accessService.getUserRole('user-1');

      expect(result).toEqual({ data: 'admin', error: null });
    });

    it('colaborador sem poderes continua colaborador, sem consultar a ficha', async () => {
      mockTables({ user_roles: ok({ role: 'employee' }), employees: ok({ id: 'emp-1' }) });
      mockRpcByName({ get_admin_permissions: ok([]), rz_my_admin_company_ids: ok([]) });

      const result = await accessService.getUserRole('user-1');

      expect(result).toEqual({ data: 'employee', error: null });
      expect(tablesQueried()).toEqual(['user_roles']);
    });

    it('falha de rede ao ver as empresas devolve erro, não «colaborador»', async () => {
      mockTables({ user_roles: ok({ role: 'employee' }) });
      mockRpcByName({ get_admin_permissions: ok([]), rz_my_admin_company_ids: schemaNotLoaded });

      const result = await accessService.getUserRole('user-1');

      expect(result.data).toBeNull();
      expect(result.error).toEqual(schemaNotLoaded.error);
    });

    it('com o papel company_admin: admin se administra empresas, senão fica com o papel guardado', async () => {
      mockTables({ user_roles: ok({ role: 'company_admin' }) });
      mockRpcByName({ get_admin_permissions: ok([]), rz_my_admin_company_ids: ok(['company-1']) });
      expect(await accessService.getUserRole('user-1')).toEqual({ data: 'admin', error: null });

      mockRpcByName({ get_admin_permissions: ok([]), rz_my_admin_company_ids: ok([]) });
      expect(await accessService.getUserRole('user-1')).toEqual({
        data: 'company_admin',
        error: null,
      });
    });

    it('falha de rede nos grupos, com a linha employee, devolve erro (não «colaborador»)', async () => {
      mockTables({ user_roles: ok({ role: 'employee' }) });
      mockRpcByName({ get_admin_permissions: schemaNotLoaded });

      const result = await accessService.getUserRole('user-1');

      expect(result.data).toBeNull();
      expect(result.error).toEqual(schemaNotLoaded.error);
    });

    it('erro permanente ao ver as empresas (função em falta) deixa-o como colaborador', async () => {
      mockTables({ user_roles: ok({ role: 'employee' }) });
      mockRpcByName({
        get_admin_permissions: ok([]),
        rz_my_admin_company_ids: {
          data: null,
          error: { code: 'PGRST202', message: 'not found' },
          status: 404,
        },
      });

      expect(await accessService.getUserRole('user-1')).toEqual({ data: 'employee', error: null });
    });

    it('quem tem o papel admin não consulta grupos nem empresas', async () => {
      mockTables({ user_roles: ok({ role: 'admin' }) });
      mockRpcByName({});

      await accessService.getUserRole('user-1');

      expect(supabase.rpc).not.toHaveBeenCalled();
    });

    it('na área do colaborador continua a entrar como colaborador', async () => {
      mockTables({ user_roles: ok({ role: 'employee' }), employees: ok({ id: 'emp-1' }) });
      mockRpcByName({ rz_my_admin_company_ids: ok(['company-1']) });

      const result = await accessService.getUserRole('user-1', { preferEmployee: true });

      expect(result).toEqual({ data: 'employee', error: null });
      expect(supabase.rpc).not.toHaveBeenCalled();
    });
  });

  it('exceção inesperada devolve erro', async () => {
    const failure = new Error('boom');
    vi.mocked(supabase.from).mockImplementation(() => {
      throw failure;
    });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await accessService.getUserRole('user-1');

    expect(result).toEqual({ data: null, error: failure });
    consoleError.mockRestore();
  });
});
