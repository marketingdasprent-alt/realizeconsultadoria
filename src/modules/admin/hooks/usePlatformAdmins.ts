import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { PlatformAdmin } from '../lib/adminsTable';

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/** Lê a mensagem de erro do corpo da resposta da função (vem em `error.context`). */
const functionError = async (error: unknown, fallback: string): Promise<string> => {
  try {
    const body = await (error as { context?: Response }).context?.json();
    if (typeof body?.error === 'string' && body.error) return body.error;
  } catch {
    /* o corpo não é JSON: fica a mensagem geral */
  }
  return fallback;
};

export interface InviteAdminInput {
  name: string;
  email: string;
  password: string;
  companyId: string;
}

/**
 * Super administradores (user_roles = admin), com o email de login para detetar contas
 * misturadas; criar conta nova de administrador (invite-admin) e retirar (remove-admin).
 */
export const usePlatformAdmins = () => {
  const [admins, setAdmins] = useState<PlatformAdmin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAdmins = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, created_at')
        .eq('role', 'admin');
      if (rolesError) throw rolesError;
      const ids = (roles ?? []).map(r => r.user_id);
      if (ids.length === 0) return setAdmins([]);

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name, email')
        .in('user_id', ids);
      let authEmails: Record<string, string> = {};
      try {
        const { data } = await supabase.functions.invoke('get-admin-auth-emails', {
          body: { user_ids: ids },
        });
        authEmails = data?.auth_emails ?? {};
      } catch {
        // Só o super admin lê os emails de login: sem isso, o conflito fica por verificar.
      }
      setAdmins(
        (roles ?? []).map(role => {
          const profile = profiles?.find(p => p.user_id === role.user_id);
          const email = profile?.email?.toLowerCase() || '';
          const login = authEmails[role.user_id]?.toLowerCase() || '';
          return {
            user_id: role.user_id,
            name: profile?.name || 'Sem nome',
            email: profile?.email || 'Email não disponível',
            auth_email: login || undefined,
            has_email_conflict: !!(login && email && login !== email),
            created_at: role.created_at,
          };
        })
      );
    } catch (caught: unknown) {
      setError(errorText(caught, 'Não foi possível carregar os administradores'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAdmins();
  }, [fetchAdmins]);

  /** Cria uma conta nova de administrador de uma empresa (para quem ainda não tem conta). */
  const invite = async (input: InviteAdminInput): Promise<void> => {
    const { data, error: invokeError } = await supabase.functions.invoke('invite-admin', {
      body: {
        email: input.email.trim(),
        name: input.name.trim() || undefined,
        password: input.password,
        company_id: input.companyId,
      },
    });
    if (invokeError)
      throw new Error(await functionError(invokeError, 'Não foi possível criar a conta.'));
    if (data?.error) throw new Error(data.error);
    await fetchAdmins();
  };

  /** Retira o acesso de super administrador. */
  const remove = async (userId: string): Promise<void> => {
    const { data, error: invokeError } = await supabase.functions.invoke('remove-admin', {
      body: { user_id: userId },
    });
    if (invokeError)
      throw new Error(
        await functionError(invokeError, 'Não foi possível remover o administrador.')
      );
    if (data?.error) throw new Error(data.error);
    await fetchAdmins();
  };

  return { admins, isLoading, error, refetch: fetchAdmins, invite, remove };
};
