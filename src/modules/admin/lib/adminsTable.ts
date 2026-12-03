// Configurações → Acessos: uma linha por pessoa que administra ou gere empresas (em vez de um
// bloco por empresa). Junta as listas de rz_company_viewers de cada empresa e os super admins.
import { countsAsAdmin, isLastAdmin } from './companyMembership';
import type { CompanyViewer } from './sharing';
import { matchesSearch } from '@/lib/utils';

/** Super admin lido de user_roles (para a palavra-passe e a reparação de conta). */
export interface PlatformAdmin {
  user_id: string;
  name: string;
  email: string;
  auth_email?: string;
  has_email_conflict?: boolean;
  created_at: string;
}

export interface AdminMembership {
  companyId: string;
  companyName: string;
  role: 'admin' | 'gestor';
  /** O único administrador da empresa: a base recusa retirá-lo. */
  lastAdmin: boolean;
  /** Super admins não se retiram aqui (gerem-se na equipa da plataforma). */
  removable: boolean;
}

export interface AdminRow {
  userId: string;
  name: string;
  email: string;
  isSuper: boolean;
  platform?: PlatformAdmin;
  memberships: AdminMembership[];
}

export interface CompanyViewers {
  company: { id: string; name: string };
  viewers: readonly CompanyViewer[];
}

export const buildAdminRows = (
  lists: readonly CompanyViewers[],
  platformAdmins: readonly PlatformAdmin[]
): AdminRow[] => {
  const rows = new Map<string, AdminRow>();
  const rowOf = (userId: string, name: string, email: string) => {
    let row = rows.get(userId);
    if (!row) {
      row = { userId, name, email, isSuper: false, memberships: [] };
      rows.set(userId, row);
    }
    return row;
  };
  for (const { company, viewers } of lists) {
    for (const viewer of viewers) {
      const row = rowOf(viewer.user_id, viewer.name, viewer.email);
      const isSuper = viewer.kind === 'super_admin';
      if (isSuper) row.isSuper = true;
      if (isSuper && !countsAsAdmin(viewer)) continue;
      row.memberships.push({
        companyId: company.id,
        companyName: company.name,
        role: viewer.kind === 'gestor' ? 'gestor' : 'admin',
        lastAdmin: isLastAdmin(viewers, viewer),
        removable: !isSuper,
      });
    }
  }
  for (const admin of platformAdmins) {
    const row = rowOf(admin.user_id, admin.name, admin.email);
    row.isSuper = true;
    row.platform = admin;
  }
  return [...rows.values()]
    .map(row => ({
      ...row,
      memberships: row.memberships.sort((a, b) => a.companyName.localeCompare(b.companyName, 'pt')),
    }))
    .sort((a, b) => Number(b.isSuper) - Number(a.isSuper) || a.name.localeCompare(b.name, 'pt'));
};

/** Super admin, Administrador (de alguma empresa) ou só Gestor. */
export const adminKindLabel = (row: AdminRow): string =>
  row.isSuper
    ? 'Super admin'
    : row.memberships.some(m => m.role === 'admin')
      ? 'Administrador'
      : 'Gestor';

export interface AdminFilters {
  companyId: string;
  search: string;
}

/** Com empresa escolhida: quem a administra ou gere, e a equipa da plataforma (vê todas). */
export const filterAdminRows = (rows: readonly AdminRow[], filters: AdminFilters): AdminRow[] =>
  rows.filter(
    row =>
      (filters.companyId === 'all' ||
        row.isSuper ||
        row.memberships.some(m => m.companyId === filters.companyId)) &&
      matchesSearch(
        [row.name, row.email, ...row.memberships.map(m => m.companyName)].join(' '),
        filters.search
      )
  );

/** «Alfa, Beta +3» (gestor marcado); a equipa da plataforma vê todas. */
export const companiesSummary = (row: AdminRow, max = 2): string => {
  if (row.isSuper && row.memberships.length === 0) return 'Todas as empresas';
  const names = row.memberships.map(m =>
    m.role === 'gestor' ? `${m.companyName} (gestor)` : m.companyName
  );
  if (names.length === 0) return '—';
  const shown = names.slice(0, max).join(', ');
  return names.length > max ? `${shown} +${names.length - max}` : shown;
};
