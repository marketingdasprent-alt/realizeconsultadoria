// Email de notificação de cada pessoa da equipa de um departamento de suporte, e os emails que o
// sistema já conhece (Acessos e fichas) para escolher. Lança o erro: é o que o React Query espera.
import { supabase } from '@/integrations/supabase/client';

export interface EmailOption {
  email: string;
  /** De quem é; null = sem dono (ex.: caixa departamental). */
  owner: string | null;
  /** Contas ligadas a este email: o dono e com quem está partilhado nos Acessos. */
  userIds: string[];
}

interface EmailSource {
  email: string | null;
  owner: { name: string; user_id: string | null } | null;
  sharedWith?: (string | null | undefined)[];
}

const IS_EMAIL = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/;

/** Um email por linha, mesmo que esteja nos Acessos e em várias fichas. */
const mergeEmails = (sources: EmailSource[]): EmailOption[] => {
  const byEmail = new Map<string, EmailOption>();
  for (const { email: raw, owner, sharedWith = [] } of sources) {
    const email = raw?.trim().toLowerCase() ?? '';
    if (!IS_EMAIL.test(email)) continue;
    const known = byEmail.get(email);
    const linked = [owner?.user_id, ...sharedWith].filter((id): id is string => !!id);
    byEmail.set(email, {
      email,
      owner: known?.owner ?? owner?.name ?? null,
      userIds: [...new Set([...(known?.userIds ?? []), ...linked])],
    });
  }
  return [...byEmail.values()].sort((a, b) => a.email.localeCompare(b.email));
};

export const memberEmailsService = {
  /** Email de notificação por conta, neste departamento. */
  list: async (departmentId: string): Promise<Map<string, string>> => {
    const { data, error } = await supabase
      .from('support_member_emails')
      .select('user_id, email')
      .eq('support_department_id', departmentId);
    if (error) throw error;
    return new Map((data ?? []).map(row => [row.user_id, row.email]));
  },

  /** Escolhe (ou muda) o email de notificação de uma pessoa neste departamento. */
  save: async (
    departmentId: string,
    userId: string,
    email: string,
    updatedBy: string | null
  ): Promise<void> => {
    const { error } = await supabase.from('support_member_emails').upsert(
      {
        support_department_id: departmentId,
        user_id: userId,
        email,
        updated_by: updatedBy,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'support_department_id,user_id' }
    );
    if (error) throw error;
  },

  /** Esquece o email de quem saiu, para não voltar sozinho se a pessoa for adicionada outra vez. */
  clear: async (departmentId: string, userId: string): Promise<void> => {
    const { error } = await supabase
      .from('support_member_emails')
      .delete()
      .eq('support_department_id', departmentId)
      .eq('user_id', userId);
    if (error) throw error;
  },

  /** Os emails que já existem no sistema: caixas dos Acessos e emails das fichas ativas. */
  options: async (): Promise<EmailOption[]> => {
    const [accesses, employees] = await Promise.all([
      supabase
        .from('accesses')
        .select(
          'username, access_categories!inner(name), employees(name, user_id), employee_department_emails(employees(user_id))'
        )
        .ilike('access_categories.name', '%email%')
        .order('username'),
      supabase.from('employees').select('email, name, user_id').eq('is_active', true).order('name'),
    ]);
    if (accesses.error) throw accesses.error;
    if (employees.error) throw employees.error;
    return mergeEmails([
      ...(accesses.data ?? []).map(row => ({
        email: row.username,
        owner: row.employees,
        sharedWith: row.employee_department_emails.map(share => share.employees?.user_id),
      })),
      ...(employees.data ?? []).map(row => ({ email: row.email, owner: row })),
    ]);
  },
};
