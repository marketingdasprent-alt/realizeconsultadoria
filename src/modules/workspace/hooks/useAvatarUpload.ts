import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { CHAT_KEYS } from '@/modules/messenger/lib/cache';
import { useWorkspace } from '../context/workspaceContext';
import { prepareAvatar } from '../lib/avatars';
import { profileService } from '../services/profileService';

/** Nova fotografia do próprio perfil: recorta, reduz, envia e atualiza o diretório. */
export const useAvatarUpload = () => {
  const { user, isPreview } = useWorkspace();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const upload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    if (isPreview) {
      toast({ title: 'Pré-visualização', description: 'Aqui não se guardam fotografias.' });
      return;
    }
    setBusy(true);
    try {
      const { blob, ext } = await prepareAvatar(file);
      const { error } = await profileService.uploadAvatar(user.userId, blob, ext);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: CHAT_KEYS.directory });
      toast({ title: 'Fotografia atualizada' });
    } catch (error: unknown) {
      toast({
        title: 'A fotografia não foi guardada',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  return { busy, upload };
};
