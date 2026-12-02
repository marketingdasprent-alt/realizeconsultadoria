import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/lib/constants';
import { MERGED_ADMIN_PATHS, SECTIONS } from '../../lib/sections';
import { MANAGEMENT_LABEL, useAdminMenu } from '../useManagementGroup';

const access = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('../useIsAdmin', () => ({
  useAdminAccess: () => ({ isAdmin: access.isAdmin, isLoading: false }),
}));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({ canView: () => true, isLoading: false }),
}));

const managementPaths = () => {
  const { result } = renderHook(() => useAdminMenu([]));
  return (
    result.current.find(group => group.label === MANAGEMENT_LABEL)?.modules.map(m => m.path) ?? []
  );
};

describe('menu do admin no Workspace', () => {
  beforeEach(() => {
    access.isAdmin = true;
  });

  it('Colaboradores nunca aparece na Gestão (vive dentro de Pessoas)', () => {
    expect(managementPaths()).not.toContain(ROUTES.ADMIN.EMPLOYEES);
  });

  it('o caminho de Colaboradores está explícito, sem depender dos separadores', () => {
    const tabPaths = SECTIONS.flatMap(section => section.tabs.map(tab => tab.path));
    expect(MERGED_ADMIN_PATHS.has(ROUTES.ADMIN.EMPLOYEES)).toBe(true);
    // Continua a valer se o separador «Fichas e documentos» sair de SECTIONS
    expect(MERGED_ADMIN_PATHS.has(ROUTES.ADMIN.TIMECLOCK)).toBe(true);
    expect(tabPaths).toContain('/colaborador/pessoas');
  });

  it('as outras páginas só de admin continuam na Gestão', () => {
    expect(managementPaths()).toContain(ROUTES.ADMIN.COMPANIES);
  });

  it('quem não é administrador não recebe grupo de Gestão', () => {
    access.isAdmin = false;
    expect(managementPaths()).toEqual([]);
  });
});
