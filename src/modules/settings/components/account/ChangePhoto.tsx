import React, { useRef } from 'react';
import { Camera } from 'lucide-react';
import { useAvatarUpload } from '@/modules/workspace/hooks/useAvatarUpload';
import { SettingsButton } from '../controls';

/** "Mudar foto": abre a escolha de ficheiro e envia. */
export const ChangePhoto: React.FC = () => {
  const input = useRef<HTMLInputElement>(null);
  const { busy, upload } = useAvatarUpload();
  return (
    <>
      <SettingsButton icon={Camera} isPending={busy} onClick={() => input.current?.click()}>
        Mudar foto
      </SettingsButton>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Escolher fotografia"
        className="hidden"
        onChange={event => {
          void upload(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </>
  );
};
