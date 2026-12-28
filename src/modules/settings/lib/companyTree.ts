import { compareText, matchesText } from '@/lib/text';

export interface TreeCompany {
  id: string;
  name: string;
  nif: string;
  isActive: boolean;
  /** Pessoas com ficha ativa; null se quem vê não pode saber. */
  people: number | null;
}

export interface CompanyBranch {
  /** null = empresas que não estão em nenhum grupo. */
  group: { id: string; name: string } | null;
  companies: TreeCompany[];
}

/** Procurar pelo nome do grupo mostra o grupo inteiro; grupos sem resultados não aparecem. */
export const companyTree = (
  companies: { id: string; name: string; nif: string | null; is_active: boolean | null }[],
  groups: { id: string; name: string; members: { companyId: string }[] }[],
  counts: Map<string, number> | null,
  search: string
): CompanyBranch[] => {
  const rows = companies
    .map(c => ({
      id: c.id,
      name: c.name,
      nif: c.nif ?? '',
      isActive: c.is_active !== false,
      people: counts ? (counts.get(c.id) ?? 0) : null,
    }))
    .sort((a, b) => compareText(a.name, b.name));
  const found = (row: TreeCompany) => matchesText(search, row.name, row.nif);
  const grouped = new Set(groups.flatMap(g => g.members.map(m => m.companyId)));
  const branches: CompanyBranch[] = groups.map(({ id, name, members }) => {
    const ids = new Set(members.map(m => m.companyId));
    const inside = rows.filter(row => ids.has(row.id));
    return {
      group: { id, name },
      companies: matchesText(search, name) ? inside : inside.filter(found),
    };
  });
  branches.push({ group: null, companies: rows.filter(row => !grouped.has(row.id) && found(row)) });
  return branches.filter(branch => branch.companies.length > 0);
};
