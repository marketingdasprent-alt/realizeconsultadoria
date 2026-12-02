import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { adminEmployeeRoutes, useEmployeeRoutes } from '../useEmployeeRoutes';

describe('useEmployeeRoutes', () => {
  it('aponta a lista para a área de admin', () => {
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

  it('devolve sempre o mesmo objeto entre renders', () => {
    const { result, rerender } = renderHook(() => useEmployeeRoutes());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
