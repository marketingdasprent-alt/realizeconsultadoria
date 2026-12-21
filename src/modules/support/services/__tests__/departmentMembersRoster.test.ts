import { beforeEach, describe, expect, it, vi } from 'vitest';
import { departmentMembersService } from '../departmentMembersService';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { supabase } from '@/integrations/supabase/client';

const person = (user_id: string, name: string, is_active: boolean) => ({
  user_id,
  name,
  company_id: 'c1',
  department: null,
  is_active,
});

/** Cada tabela devolve as suas linhas, filtradas pelo `in` (fichas por user_id ou admin_user_id). */
const mockDb = (tables: Record<string, Record<string, unknown>[]>) => {
  vi.mocked(supabase.from).mockImplementation(((table: string) => {
    let rows = tables[table] ?? [];
    const builder: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'not', 'order']) {
      builder[method] = vi.fn(() => builder);
    }
    builder.in = vi.fn((col: string, values: unknown[]) => {
      rows = rows.filter(row => values.includes(row[col]));
      return builder;
    });
    builder.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: rows, error: null, count: null }).then(resolve);
    return builder;
  }) as unknown as typeof supabase.from);
};

describe('departmentMembersService.roster: membros adicionados à mão', () => {
  beforeEach(() => vi.clearAllMocks());

  it('quem só tem fichas inativas sai da equipa; contas sem ficha ficam', async () => {
    mockDb({
      support_department_members: [
        { user_id: 'u-ativo' },
        { user_id: 'u-inativo' },
        { user_id: 'u-duas-fichas' },
        { user_id: 'u-admin' },
        { user_id: 'u-admin-de-inativo' },
      ],
      employees: [
        { admin_user_id: 'u-admin-de-inativo', is_active: false },
        person('u-ativo', 'Ana', true),
        person('u-inativo', 'Leandro', false),
        person('u-duas-fichas', 'Rui', false),
        person('u-duas-fichas', 'Rui', true),
      ],
    });
    const roster = await departmentMembersService.roster('dep-1');
    expect(roster.members.map(m => [m.user_id, m.name])).toEqual([
      ['u-ativo', 'Ana'],
      ['u-duas-fichas', 'Rui'],
      ['u-admin', null],
    ]);
  });
});
