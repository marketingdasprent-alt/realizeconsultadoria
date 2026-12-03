import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminEmployeeRoutes,
  useEmployeeRoutes,
  workspaceEmployeeRoutes,
} from '../useEmployeeRoutes';

const auth = vi.hoisted(() => ({ role: 'admin' as string | null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ role: auth.role }) }));

describe('useEmployeeRoutes', () => {
  beforeEach(() => {
    auth.role = 'admin';
  });

  it('na conta só de admin aponta a lista para a área de admin', () => {
    const { result } = renderHook(() => useEmployeeRoutes());
    expect(result.current.list).toBe('/admin/colaboradores');
  });

  it('monta o caminho da ficha pelo id da ficha', () => {
    expect(adminEmployeeRoutes.record('abc-123')).toBe('/admin/colaboradores/abc-123');
  });

  it('cria sem empresa quando não há empresa escolhida', () => {
    expect(adminEmployeeRoutes.create()).toBe('/admin/colaboradores/novo');
    expect(adminEmployeeRoutes.create(null)).toBe('/admin/colaboradores/novo');
    expect(adminEmployeeRoutes.create('')).toBe('/admin/colaboradores/novo');
  });

  it('cria já com a empresa escolhida, com o valor codificado', () => {
    expect(adminEmployeeRoutes.create('c-1')).toBe('/admin/colaboradores/novo?empresa=c-1');
    expect(adminEmployeeRoutes.create('a b&c')).toBe('/admin/colaboradores/novo?empresa=a%20b%26c');
  });

  it('na conta de colaborador (também admin) aponta para Colaboradores no Workspace', () => {
    auth.role = 'employee';
    const { result } = renderHook(() => useEmployeeRoutes());
    expect(result.current).toBe(workspaceEmployeeRoutes);
    expect(result.current.list).toBe('/colaborador/pessoas');
    expect(result.current.record('e1')).toBe('/colaborador/pessoas/ficha/e1');
    expect(result.current.create('c1')).toBe('/colaborador/pessoas/novo?empresa=c1');
  });

  it('devolve sempre o mesmo objeto entre renders', () => {
    const { result, rerender } = renderHook(() => useEmployeeRoutes());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
