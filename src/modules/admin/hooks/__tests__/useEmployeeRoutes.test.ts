import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useEmployeeRoutes } from '../useEmployeeRoutes';

describe('useEmployeeRoutes', () => {
  const routes = renderHook(() => useEmployeeRoutes()).result.current;

  it('aponta a lista para a área de admin', () => {
    expect(routes.list).toBe('/admin/colaboradores');
  });

  it('monta o caminho da ficha pelo id da ficha', () => {
    expect(routes.record('abc-123')).toBe('/admin/colaboradores/abc-123');
  });

  it('cria sem empresa quando não há empresa escolhida', () => {
    expect(routes.create()).toBe('/admin/colaboradores/novo');
    expect(routes.create(null)).toBe('/admin/colaboradores/novo');
  });

  it('cria já com a empresa escolhida', () => {
    expect(routes.create('c-1')).toBe('/admin/colaboradores/novo?empresa=c-1');
  });
});
