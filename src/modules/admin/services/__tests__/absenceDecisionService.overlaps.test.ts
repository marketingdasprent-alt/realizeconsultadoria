import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AbsenceRequest } from '../../lib/absenceRequests';
import { absenceDecisionService } from '../absenceDecisionService';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { supabase } from '@/integrations/supabase/client';

/** Regista os filtros eq e devolve as linhas dadas. */
const mockDb = (rows: unknown[]) => {
  const eqs: [string, unknown][] = [];
  const builder: Record<string, unknown> = {
    select: vi.fn((columns: string) => (eqs.push(['select', columns]), builder)),
    lte: vi.fn(() => builder),
    gte: vi.fn(() => builder),
    neq: vi.fn(() => builder),
    in: vi.fn(() => builder),
    eq: vi.fn((col: string, val: unknown) => (eqs.push([col, val]), builder)),
    order: vi.fn(() => Promise.resolve({ data: rows, error: null })),
  };
  vi.mocked(supabase.from).mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
  return eqs;
};

const request = { employee_id: 'emp-1', company: { id: 'c1' } } as unknown as AbsenceRequest;

describe('absenceDecisionService.overlaps: colegas ausentes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('só conta colegas ativos da mesma empresa', async () => {
    const eqs = mockDb([]);
    await absenceDecisionService.overlaps(request, '2026-12-01', '2026-12-05');
    expect(eqs).toContainEqual(['absences.employees.company_id', 'c1']);
    expect(eqs).toContainEqual(['absences.employees.is_active', true]);
    // !inner nos dois níveis: sem ele o filtro não tira a linha
    const columns = String(eqs.find(([key]) => key === 'select')?.[1]);
    expect(columns).toContain('absences!inner(');
    expect(columns).toContain('employees!inner(name, company_id, is_active)');
  });

  it('devolve os colegas que a base deu', async () => {
    mockDb([
      {
        start_date: '2026-12-02',
        end_date: '2026-12-03',
        absences: { status: 'pending', absence_type: 'vacation', employees: { name: 'Ana' } },
      },
    ]);
    const { data, error } = await absenceDecisionService.overlaps(
      request,
      '2026-12-01',
      '2026-12-05'
    );
    expect(error).toBeNull();
    expect(data).toEqual([
      {
        name: 'Ana',
        absenceType: 'vacation',
        start: '2026-12-02',
        end: '2026-12-03',
        pending: true,
      },
    ]);
  });
});
