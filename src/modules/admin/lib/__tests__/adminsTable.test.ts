import { describe, it, expect } from 'vitest';
import { adminKindLabel, buildAdminRows, companiesSummary, filterAdminRows } from '../adminsTable';
import type { CompanyViewer } from '../sharing';

const viewer = (
  user_id: string,
  name: string,
  kind: CompanyViewer['kind'],
  is_company_admin?: boolean
): CompanyViewer => ({
  user_id,
  name,
  email: `${user_id}@x.pt`,
  kind,
  role: kind,
  is_company_admin,
});

const A = { id: 'a', name: 'Alfa' };
const B = { id: 'b', name: 'Beta' };
const C = { id: 'c', name: 'Gama' };

const rows = buildAdminRows(
  [
    {
      company: A,
      viewers: [
        viewer('ana', 'Ana', 'admin_empresa', true),
        viewer('rui', 'Rui', 'gestor', false),
        viewer('sup', 'Sofia', 'super_admin', false),
      ],
    },
    {
      company: B,
      viewers: [
        viewer('ana', 'Ana', 'admin_empresa', true),
        viewer('sup', 'Sofia', 'super_admin', true),
      ],
    },
    { company: C, viewers: [viewer('ana', 'Ana', 'admin_empresa', true)] },
  ],
  [{ user_id: 'sup', name: 'Sofia', email: 'sup@x.pt', created_at: '2026-01-01' }]
);

describe('adminsTable', () => {
  it('junta as empresas de cada pessoa numa linha; super admins primeiro', () => {
    expect(rows.map(r => r.name)).toEqual(['Sofia', 'Ana', 'Rui']);
    const ana = rows.find(r => r.userId === 'ana')!;
    expect(ana.memberships.map(m => m.companyName)).toEqual(['Alfa', 'Beta', 'Gama']);
    expect(ana.memberships.find(m => m.companyId === 'c')?.lastAdmin).toBe(true);
    expect(ana.memberships.find(m => m.companyId === 'b')?.lastAdmin).toBe(false);
  });

  it('o super admin só conta nas empresas de que é mesmo administrador, e não se retira', () => {
    const sofia = rows.find(r => r.userId === 'sup')!;
    expect(sofia.isSuper).toBe(true);
    expect(sofia.platform?.email).toBe('sup@x.pt');
    expect(sofia.memberships).toEqual([
      expect.objectContaining({ companyId: 'b', removable: false }),
    ]);
  });

  it('tipo e resumo das empresas', () => {
    const [sofia, ana, rui] = rows;
    expect(adminKindLabel(sofia)).toBe('Super admin');
    expect(adminKindLabel(ana)).toBe('Administrador');
    expect(adminKindLabel(rui)).toBe('Gestor');
    expect(companiesSummary(ana)).toBe('Alfa, Beta +1');
    expect(companiesSummary(rui)).toBe('Alfa (gestor)');
  });

  it('filtra por empresa (a equipa da plataforma fica sempre) e por texto sem acentos', () => {
    expect(filterAdminRows(rows, { companyId: 'c', search: '' }).map(r => r.name)).toEqual([
      'Sofia',
      'Ana',
    ]);
    expect(filterAdminRows(rows, { companyId: 'all', search: 'gama' }).map(r => r.name)).toEqual([
      'Ana',
    ]);
  });
});
