import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

type Tables = Database['public']['Tables'];
export type SupportTeam = Tables['support_departments']['Row'];
export type SupportSubject = Tables['support_ticket_subjects']['Row'];

export interface TeamInput {
  name: string;
  description: string | null;
}

export interface SubjectInput {
  label: string;
  department_id: string | null;
  default_priority: string;
}

type Failure = { message: string } | null;
const check = ({ error }: { error: Failure }) => {
  if (error) throw error;
};

const nextOrder = (rows: { sort_order: number | null }[]) =>
  Math.max(0, ...rows.map(row => row.sort_order ?? 0)) + 1;

export const supportSettingsService = {
  async load(): Promise<{ teams: SupportTeam[]; subjects: SupportSubject[] }> {
    const [teams, subjects] = await Promise.all([
      supabase.from('support_departments').select('*').order('sort_order', { ascending: true }),
      supabase.from('support_ticket_subjects').select('*').order('sort_order', { ascending: true }),
    ]);
    check(teams);
    check(subjects);
    return { teams: teams.data ?? [], subjects: subjects.data ?? [] };
  },

  async createTeam(input: TeamInput, teams: SupportTeam[]) {
    check(
      await supabase
        .from('support_departments')
        .insert({ ...input, sort_order: nextOrder(teams), is_active: true })
    );
  },
  async updateTeam(id: string, values: Partial<TeamInput & { is_active: boolean }>) {
    check(await supabase.from('support_departments').update(values).eq('id', id));
  },
  async deleteTeam(id: string) {
    check(await supabase.from('support_departments').delete().eq('id', id));
  },

  async createSubject(input: SubjectInput, subjects: SupportSubject[]) {
    check(
      await supabase
        .from('support_ticket_subjects')
        .insert({ ...input, sort_order: nextOrder(subjects), is_active: true })
    );
  },
  async updateSubject(id: string, values: Partial<SubjectInput & { is_active: boolean }>) {
    check(await supabase.from('support_ticket_subjects').update(values).eq('id', id));
  },
  async deleteSubject(id: string) {
    check(await supabase.from('support_ticket_subjects').delete().eq('id', id));
  },

  /** Grava só as linhas cuja posição mudou. */
  async saveOrder(
    table: 'support_departments' | 'support_ticket_subjects',
    changes: { id: string; sort_order: number }[]
  ) {
    const results = await Promise.all(
      changes.map(({ id, sort_order }) => supabase.from(table).update({ sort_order }).eq('id', id))
    );
    results.forEach(check);
  },
};
