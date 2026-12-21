// Quem responde aos tickets de um departamento de suporte: pessoas adicionadas à mão
// (support_department_members) e pessoas que entram pelo departamento da ficha
// (support_department_teams). Quem pode ler e escrever decide a BD (RLS).
// Ao contrário dos outros serviços, lança o erro: é o que o React Query espera.
import { supabase } from '@/integrations/supabase/client';

export interface PersonRow {
  user_id: string;
  name: string;
  company_id: string;
  department: string | null;
  is_active: boolean;
}

export interface DepartmentMember {
  user_id: string;
  /** null = conta sem ficha de colaborador. */
  name: string | null;
  company_id: string | null;
  /** Adicionada à mão ao departamento. */
  isManual: boolean;
  /** Departamentos da ficha, ligados a este, que também a fazem entrar. */
  viaDepartments: string[];
}

export interface DepartmentRoster {
  members: DepartmentMember[];
  /** Departamentos da ficha ligados a este departamento de suporte. */
  links: string[];
  /** false = a BD tem mais fichas do que as que devolveu (limite de linhas). */
  isComplete: boolean;
}

/** Um DELETE que a RLS filtra não dá erro: dá zero linhas. Não pode passar por sucesso. */
export const NOTHING_CHANGED = 'NOTHING_CHANGED';
/** A lista da ficha veio cortada: desligá-la agora tirava o acesso a quem falta nela. */
export const ROSTER_INCOMPLETE = 'ROSTER_INCOMPLETE';

const PERSON_COLUMNS = 'user_id, name, company_id, department, is_active';
const escapeLike = (value: string) => value.replace(/[\\%_]/g, match => `\\${match}`);

/** Por nome; contas sem nome no fim. */
const byName = (a: DepartmentMember, b: DepartmentMember): number => {
  if (a.name === null || b.name === null) return Number(a.name === null) - Number(b.name === null);
  return a.name.localeCompare(b.name, 'pt');
};

/** Uma pessoa pode ter várias fichas (empresas): fica a primeira de cada conta. */
const uniquePeople = (rows: PersonRow[]): PersonRow[] => {
  const byUser = new Map<string, PersonRow>();
  for (const row of rows) if (!byUser.has(row.user_id)) byUser.set(row.user_id, row);
  return [...byUser.values()];
};

const fetchLinks = async (departmentId: string): Promise<string[]> => {
  const { data, error } = await supabase
    .from('support_department_teams')
    .select('department')
    .eq('support_department_id', departmentId);
  if (error) throw error;
  return (data ?? []).map(row => row.department).sort((a, b) => a.localeCompare(b, 'pt'));
};

/** As fichas ativas, com conta, destes departamentos (uma linha por ficha). */
const fetchFichas = async (
  departments: string[]
): Promise<{ rows: PersonRow[]; isComplete: boolean }> => {
  if (departments.length === 0) return { rows: [], isComplete: true };
  const { data, error, count } = await supabase
    .from('employees')
    .select(PERSON_COLUMNS, { count: 'exact' })
    .eq('is_active', true)
    .not('user_id', 'is', null)
    .in('department', departments)
    .order('name');
  if (error) throw error;
  const rows = (data ?? []) as PersonRow[];
  return { rows, isComplete: (count ?? rows.length) <= rows.length };
};

const fetchManualIds = async (departmentId: string): Promise<string[]> => {
  const { data, error } = await supabase
    .from('support_department_members')
    .select('user_id')
    .eq('support_department_id', departmentId);
  if (error) throw error;
  return (data ?? []).map(row => row.user_id);
};

const fetchPeople = async (userIds: string[]): Promise<PersonRow[]> => {
  if (userIds.length === 0) return [];
  const { data, error } = await supabase
    .from('employees')
    .select(PERSON_COLUMNS)
    .in('user_id', userIds);
  if (error) throw error;
  return (data ?? []) as PersonRow[];
};

/** Estado das fichas ligadas a contas de admin (admin_user_id): a mesma pessoa que a ficha. */
const fetchAdminLinks = async (
  userIds: string[]
): Promise<{ admin_user_id: string; is_active: boolean }[]> => {
  if (userIds.length === 0) return [];
  const { data, error } = await supabase
    .from('employees')
    .select('admin_user_id, is_active')
    .in('admin_user_id', userIds);
  if (error) throw error;
  return (data ?? []) as { admin_user_id: string; is_active: boolean }[];
};

/** Como na BD (rz_account_is_active): só tem fichas, e todas inativas. Sem ficha conta como ativa. */
const inactiveAccounts = (
  people: PersonRow[],
  adminLinks: { admin_user_id: string; is_active: boolean }[]
): Set<string> => {
  const states = new Map<string, boolean[]>();
  const add = (id: string, active: boolean) => states.set(id, [...(states.get(id) ?? []), active]);
  // Só `false` conta como inativo (como nas regras da BD: coalesce(is_active, true)).
  for (const person of people) add(person.user_id, person.is_active !== false);
  for (const link of adminLinks) add(link.admin_user_id, link.is_active !== false);
  return new Set([...states].filter(([, list]) => !list.some(Boolean)).map(([id]) => id));
};

const fetchRoster = async (departmentId: string): Promise<DepartmentRoster> => {
  const [manualIds, links] = await Promise.all([
    fetchManualIds(departmentId),
    fetchLinks(departmentId),
  ]);
  const [manualPeople, adminLinks, fichas] = await Promise.all([
    fetchPeople(manualIds),
    fetchAdminLinks(manualIds),
    fetchFichas(links),
  ]);

  // Como na BD: quem só tem fichas inativas não atende, mesmo adicionado à mão.
  const inactiveIds = inactiveAccounts(manualPeople, adminLinks);
  const active = manualPeople.filter(person => person.is_active !== false);
  const known = new Map(uniquePeople(active).map(person => [person.user_id, person]));
  const members = new Map<string, DepartmentMember>(
    manualIds
      .filter(id => !inactiveIds.has(id))
      .map(id => [
        id,
        {
          user_id: id,
          name: known.get(id)?.name ?? null,
          company_id: known.get(id)?.company_id ?? null,
          isManual: true,
          viaDepartments: [],
        },
      ])
  );
  for (const ficha of fichas.rows) {
    const member = members.get(ficha.user_id) ?? {
      user_id: ficha.user_id,
      name: ficha.name,
      company_id: ficha.company_id,
      isManual: false,
      viaDepartments: [],
    };
    const viaDepartments = new Set([...member.viaDepartments, ficha.department ?? '']);
    members.set(ficha.user_id, { ...member, viaDepartments: [...viaDepartments] });
  }
  return {
    members: [...members.values()].sort(byName),
    links,
    isComplete: fichas.isComplete,
  };
};

const addPeople = async (
  departmentId: string,
  userIds: string[],
  createdBy: string | null
): Promise<void> => {
  if (userIds.length === 0) return;
  const rows = userIds.map(user_id => ({
    support_department_id: departmentId,
    user_id,
    created_by: createdBy,
  }));
  const { error } = await supabase
    .from('support_department_members')
    .upsert(rows, { onConflict: 'support_department_id,user_id', ignoreDuplicates: true });
  if (error) throw error;
};

const unlink = async (departmentId: string, departments: string[]): Promise<void> => {
  const { data, error } = await supabase
    .from('support_department_teams')
    .delete()
    .eq('support_department_id', departmentId)
    .in('department', departments)
    .select('department');
  if (error) throw error;
  if (!data?.length) throw { code: NOTHING_CHANGED };
};

const deleteManual = async (departmentId: string, userId: string): Promise<void> => {
  const { data, error } = await supabase
    .from('support_department_members')
    .delete()
    .eq('support_department_id', departmentId)
    .eq('user_id', userId)
    .select('user_id');
  if (error) throw error;
  if (!data?.length) throw { code: NOTHING_CHANGED };
};

export const departmentMembersService = {
  /** Toda a gente que responde aos tickets do departamento e os departamentos da ficha ligados. */
  roster: fetchRoster,

  /** Adiciona pessoas; quem já lá estiver fica como está. */
  addPeople,

  /** Desliga departamentos da ficha: quem só entrava por eles deixa de responder aqui. */
  unlink,

  /** Liga um departamento da ficha: quem o tiver passa a responder aqui. */
  link: async (departmentId: string, department: string): Promise<void> => {
    const { error } = await supabase
      .from('support_department_teams')
      .insert({ support_department_id: departmentId, department });
    if (error) throw error;
  },

  /**
   * Tira uma pessoa do departamento. Se ela entra pela ficha, essa ligação acaba: os colegas que
   * entravam por ela passam primeiro a membros diretos, para ninguém perder o acesso. Por esta
   * ordem uma falha a meio nunca deixa um colega de fora e repetir a ação é seguro.
   */
  removePerson: async (
    departmentId: string,
    userId: string,
    removedBy: string | null
  ): Promise<void> => {
    // Lido de novo: a lista no ecrã pode já não ser a da BD.
    const { members, isComplete } = await fetchRoster(departmentId);
    const person = members.find(member => member.user_id === userId);
    if (!person) throw { code: NOTHING_CHANGED };

    if (person.viaDepartments.length > 0) {
      if (!isComplete) throw { code: ROSTER_INCOMPLETE };
      const colleagues = members.filter(
        member =>
          member.user_id !== userId &&
          !member.isManual &&
          member.viaDepartments.some(name => person.viaDepartments.includes(name))
      );
      await addPeople(
        departmentId,
        colleagues.map(member => member.user_id),
        removedBy
      );
      await unlink(departmentId, person.viaDepartments);
    }
    if (person.isManual) await deleteManual(departmentId, userId);
  },

  companyNames: async (): Promise<Map<string, string>> => {
    const { data, error } = await supabase.from('companies').select('id, name');
    if (error) throw error;
    return new Map((data ?? []).map(company => [company.id, company.name]));
  },

  /** Os departamentos que existem nas fichas ativas, escritos tal como lá estão. */
  fichaDepartments: async (): Promise<string[]> => {
    const { data, error } = await supabase
      .from('employees')
      .select('department')
      .eq('is_active', true)
      .not('department', 'is', null);
    if (error) throw error;
    const names = new Set<string>();
    for (const row of data ?? []) {
      // O nome fica como está na ficha: a BD liga por igualdade exata.
      if (row.department?.trim()) names.add(row.department);
    }
    return [...names].sort((a, b) => a.localeCompare(b, 'pt'));
  },

  /** Colaboradores ativos, com conta, que têm um destes departamentos na ficha. */
  peopleOfFichaDepartments: async (departments: string[]): Promise<PersonRow[]> =>
    uniquePeople((await fetchFichas(departments)).rows),

  /** Colaboradores ativos, com conta, por parte do nome. */
  searchPeople: async (term: string): Promise<PersonRow[]> => {
    const { data, error } = await supabase
      .from('employees')
      .select(PERSON_COLUMNS)
      .eq('is_active', true)
      .not('user_id', 'is', null)
      .ilike('name', `%${escapeLike(term)}%`)
      .order('name')
      .limit(30);
    if (error) throw error;
    return uniquePeople((data ?? []) as PersonRow[]);
  },
};
