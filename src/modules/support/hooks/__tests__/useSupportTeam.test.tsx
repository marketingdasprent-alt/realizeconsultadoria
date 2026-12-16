import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSupportTeam } from '../useSupportTeam';

const departmentPeople = vi.hoisted(() => vi.fn());
vi.mock('../../services/supportService', () => ({ supportService: { departmentPeople } }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => departmentPeople.mockReset());

describe('useSupportTeam', () => {
  it('agrupa por departamento e junta vários departamentos sem repetir pessoas', async () => {
    departmentPeople.mockResolvedValue({
      data: [
        { support_department_id: 'd1', user_id: 'u-a' },
        { support_department_id: 'd1', user_id: 'u-b' },
        { support_department_id: 'd2', user_id: 'u-b' },
        { support_department_id: 'd2', user_id: 'u-c' },
      ],
      error: null,
    });
    const { result } = renderHook(() => useSupportTeam(), { wrapper });
    await waitFor(() => expect(result.current.membersOf(['d1'])).toEqual(['u-a', 'u-b']));
    expect(result.current.membersOf(['d1', 'd2'])).toEqual(['u-a', 'u-b', 'u-c']);
    expect(result.current.membersOf(['desconhecido'])).toEqual([]);
  });

  it('enquanto carrega, e se o pedido falhar, ninguém está na equipa', async () => {
    departmentPeople.mockResolvedValue({ data: null, error: { message: 'falhou' } });
    const { result } = renderHook(() => useSupportTeam(), { wrapper });
    expect(result.current.membersOf(['d1'])).toEqual([]);
    await waitFor(() => expect(departmentPeople).toHaveBeenCalled());
    expect(result.current.membersOf(['d1'])).toEqual([]);
  });

  it('desligado não faz pedido', () => {
    renderHook(() => useSupportTeam(false), { wrapper });
    expect(departmentPeople).not.toHaveBeenCalled();
  });
});
