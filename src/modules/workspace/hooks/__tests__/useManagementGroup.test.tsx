import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/lib/constants';
import { MERGED_ADMIN_PATHS, SECTIONS, sectionFor } from '../../lib/sections';
import { WORKSPACE_GROUPS } from '../../lib/navigation';
import { MANAGEMENT_LABEL, useAdminMenu } from '../useManagementGroup';

const access = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('../useIsAdmin', () => ({
  useAdminAccess: () => ({ isAdmin: access.isAdmin, isLoading: false }),
}));
vi.mock('@/modules/admin/hooks/useSalaryBlocked', () => ({ useSalaryBlocked: () => false }));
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
    expect(MERGED_ADMIN_PATHS.has(ROUTES.ADMIN.TIMECLOCK)).toBe(true);
    expect(tabPaths).toContain('/colaborador/pessoas');
  });

  it('«Pessoas» já não tem a aba «Fichas e documentos»: só o Diretório', () => {
    const people = SECTIONS.find(section => section.module === 'people');
    expect(people?.tabs.map(tab => tab.label)).toEqual(['Diretório']);
    expect(SECTIONS.flatMap(section => section.tabs.map(tab => tab.path))).not.toContain(
      ROUTES.ADMIN.EMPLOYEES
    );
    // Sem a aba, o admin vê o Diretório e a barra de separadores não aparece (menos de 2)
    expect(sectionFor('/colaborador/pessoas/ficha/e1')?.section.tabs).toHaveLength(1);
  });

  it('as outras páginas só de admin continuam na Gestão', () => {
    expect(managementPaths()).toContain(ROUTES.ADMIN.COMPANIES);
  });

  it('Tickets tem uma só entrada no menu e não volta à Gestão', () => {
    expect(managementPaths()).not.toContain(ROUTES.ADMIN.SUPPORT);
    const labels = WORKSPACE_GROUPS.flatMap(group => group.modules.map(module => module.label));
    expect(labels.filter(label => /ticket|suporte/i.test(label))).toEqual(['Tickets']);
  });

  it('quem não é administrador não recebe grupo de Gestão', () => {
    access.isAdmin = false;
    expect(managementPaths()).toEqual([]);
  });
});
