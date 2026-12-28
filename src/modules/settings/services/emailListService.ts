import { supabase } from '@/integrations/supabase/client';

export interface EmailEntry {
  id: string;
  email: string;
  is_active: boolean;
}

/** Uma lista de e-mails: ausências, aniversários ou o suporte de um departamento. */
export type EmailListId = 'absences' | 'birthdays' | `support:${string}`;

export interface EmailList {
  id: EmailListId;
  name: string;
  entries: EmailEntry[];
}

export interface EmailLists {
  absences: EmailList;
  birthdays: EmailList;
  support: EmailList[];
}

const TABLES = {
  absences: 'notification_emails_absences',
  birthdays: 'notification_emails_birthdays',
  support: 'notification_emails_support',
} as const;

const tableOf = (list: EmailListId) =>
  list === 'absences' ? TABLES.absences : list === 'birthdays' ? TABLES.birthdays : TABLES.support;

type Row = { id: string; email: string; is_active: boolean | null };
const entryOf = ({ id, email, is_active }: Row): EmailEntry => ({
  id,
  email,
  is_active: !!is_active,
});

export const emailListService = {
  async load(): Promise<EmailLists> {
    const [absences, birthdays, support, departments] = await Promise.all([
      supabase.from(TABLES.absences).select('id, email, is_active').order('created_at'),
      supabase.from(TABLES.birthdays).select('id, email, is_active').order('created_at'),
      supabase
        .from(TABLES.support)
        .select('id, email, is_active, department_id')
        .order('created_at'),
      supabase
        .from('support_departments')
        .select('id, name')
        .eq('is_active', true)
        .order('sort_order'),
    ]);
    for (const { error } of [absences, birthdays, support, departments]) if (error) throw error;
    return {
      absences: { id: 'absences', name: 'Ausências', entries: (absences.data ?? []).map(entryOf) },
      birthdays: {
        id: 'birthdays',
        name: 'Aniversários',
        entries: (birthdays.data ?? []).map(entryOf),
      },
      support: (departments.data ?? []).map(({ id, name }) => ({
        id: `support:${id}`,
        name,
        entries: (support.data ?? []).filter(row => row.department_id === id).map(entryOf),
      })),
    };
  },

  async add(list: EmailListId, email: string) {
    const { error } = list.startsWith('support:')
      ? await supabase
          .from(TABLES.support)
          .insert({ email, department_id: list.slice('support:'.length) })
      : await supabase
          .from(list === 'absences' ? TABLES.absences : TABLES.birthdays)
          .insert({ email });
    if (error) throw error;
  },
  async setActive(list: EmailListId, id: string, isActive: boolean) {
    const { error } = await supabase
      .from(tableOf(list))
      .update({ is_active: isActive })
      .eq('id', id);
    if (error) throw error;
  },
  async remove(list: EmailListId, id: string) {
    const { error } = await supabase.from(tableOf(list)).delete().eq('id', id);
    if (error) throw error;
  },
};
