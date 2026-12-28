// A própria conta: dados do administrador e palavra-passe.
import { createClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export interface AdminProfile {
  name: string;
  email: string;
  phone: string;
}

const sessionUser = async () => {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('A sessão terminou. Entre outra vez.');
  return data.session.user;
};

/** Confirma a palavra-passe à parte, sem trocar a sessão aberta (que pode já ter os dois passos). */
const passwordIsRight = async (email: string, password: string): Promise<boolean> => {
  const probe = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'rz-password-check' } }
  );
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === 'invalid_credentials') return false;
    throw error;
  }
  await probe.auth.signOut({ scope: 'local' });
  return true;
};

export const accountService = {
  getProfile: async (): Promise<AdminProfile> => {
    const user = await sessionUser();
    const { data, error } = await supabase
      .from('profiles')
      .select('name, email, phone')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) throw error;
    return {
      name: data?.name ?? '',
      email: data?.email ?? user.email ?? '',
      phone: data?.phone ?? '',
    };
  },

  saveProfile: async ({ name, phone }: Pick<AdminProfile, 'name' | 'phone'>): Promise<void> => {
    const user = await sessionUser();
    const { error } = await supabase
      .from('profiles')
      .update({ name: name.trim(), phone: phone.trim() })
      .eq('user_id', user.id);
    if (error) throw error;
  },

  changePassword: async (current: string, next: string): Promise<void> => {
    const user = await sessionUser();
    if (!user.email || !(await passwordIsRight(user.email, current)))
      throw new Error('A palavra-passe atual não está certa.');
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw error;
  },
};
