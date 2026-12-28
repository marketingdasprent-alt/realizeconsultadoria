import { compareText, fold, sameText } from '@/lib/text';
import { isBoardName, rankOf } from '@/modules/social/lib/orgchart';

export interface DepartmentPerson {
  id: string;
  user_id: string | null;
  name: string;
  position: string | null;
  department: string | null;
}

export interface DepartmentNode<T extends DepartmentPerson> {
  id: string;
  name: string;
  /** Quem lidera: função com acesso de administrador neste departamento. */
  leads: T[];
  members: T[];
}

export interface DepartmentChart<T extends DepartmentPerson> {
  /** Direção: fica em cima, ligada aos restantes. */
  board: DepartmentNode<T> | null;
  departments: DepartmentNode<T>[];
  unassigned: T[];
}

/** Põe cada pessoa no departamento da ficha; quem lidera fica no departamento que lidera. */
export const departmentChart = <T extends DepartmentPerson>(
  departments: { id: string; name: string }[],
  people: T[],
  leaders: { employeeId: string; department: string }[]
): DepartmentChart<T> => {
  const leadsIn = new Map(leaders.map(l => [`${l.employeeId}|${fold(l.department)}`, true]));
  const byRank = (a: T, b: T) =>
    rankOf(b.position) - rankOf(a.position) || compareText(a.name, b.name);
  const nodes = departments.map(({ id, name }) => {
    const isLead = (p: T) => leadsIn.has(`${p.id}|${fold(name)}`);
    return {
      id,
      name,
      leads: people.filter(isLead).sort(byRank),
      members: people.filter(p => !isLead(p) && sameText(p.department, name)).sort(byRank),
    };
  });
  const board = nodes.find(node => isBoardName(node.name)) ?? null;
  return {
    board,
    departments: nodes.filter(node => node !== board),
    unassigned: people
      .filter(p => !departments.some(d => sameText(d.name, p.department)))
      .sort(byRank),
  };
};
