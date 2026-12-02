import { supabase } from '@/integrations/supabase/client';

export const profileService = {
  /** Fotografias de perfil (caminho no bucket "avatars") de quem já pôs uma, por utilizador. */
  getAvatarPaths: async (): Promise<{
    data: { user_id: string; avatar_path: string }[] | null;
    error: unknown;
  }> => {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('user_id, avatar_path')
      .not('avatar_path', 'is', null);
    return { data: (data ?? []) as { user_id: string; avatar_path: string }[], error };
  },

  /** Fichas com conta de administração à parte: a conta de administração e a de trabalho dela. */
  getAdminAccountLinks: async (): Promise<{
    data: { admin_user_id: string; user_id: string }[] | null;
    error: unknown;
  }> => {
    const { data, error } = await supabase
      .from('employees')
      .select('user_id, admin_user_id')
      .not('admin_user_id', 'is', null)
      .not('user_id', 'is', null);
    return { data: (data ?? []) as { admin_user_id: string; user_id: string }[], error };
  },
};
