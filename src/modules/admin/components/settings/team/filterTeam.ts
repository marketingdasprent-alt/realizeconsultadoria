import { matchesText } from '@/lib/text';
import type { CatalogItem, PositionItem } from '../../../services/catalogService';

/** Identificador da entrada «Sem departamento» na lista da esquerda. */
export const UNASSIGNED = '__sem-departamento__';

/** Funções sem departamento (ou com um departamento que já não existe). */
export const unassignedPositions = (departments: CatalogItem[], positions: PositionItem[]) =>
  positions.filter(p => !p.departmentId || !departments.some(d => d.id === p.departmentId));

export interface TeamView {
  /** Departamentos a mostrar à esquerda (com a pesquisa, só os que têm resultados). */
  departments: CatalogItem[];
  /** Funções a mostrar para cada departamento (chave: id ou UNASSIGNED). */
  positionsOf: (departmentId: string) => PositionItem[];
  unassigned: PositionItem[];
}

/**
 * Pesquisa sem maiúsculas nem acentos. Um departamento cujo nome bate mostra todas as funções;
 * senão só aparecem as funções cujo nome bate (e o departamento só se tiver alguma).
 */
export const filterTeam = (
  departments: CatalogItem[],
  positions: PositionItem[],
  query: string
): TeamView => {
  const term = query.trim();
  const unassigned = unassignedPositions(departments, positions);
  const own = (departmentId: string) =>
    departmentId === UNASSIGNED
      ? unassigned
      : positions.filter(p => p.departmentId === departmentId);

  if (!term) return { departments, positionsOf: own, unassigned };

  const deptMatches = new Set(departments.filter(d => matchesText(term, d.name)).map(d => d.id));
  const positionsOf = (departmentId: string) =>
    deptMatches.has(departmentId)
      ? own(departmentId)
      : own(departmentId).filter(p => matchesText(term, p.name));

  return {
    departments: departments.filter(d => positionsOf(d.id).length > 0 || deptMatches.has(d.id)),
    positionsOf,
    unassigned: unassigned.filter(p => matchesText(term, p.name)),
  };
};
