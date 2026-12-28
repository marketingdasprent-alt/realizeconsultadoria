import React, { useRef } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { useAvatarUpload } from '../../hooks/useAvatarUpload';

/** Câmara sobre o avatar do próprio perfil: escolher, recortar, reduzir e enviar a foto. */
export const AvatarUploadButton: React.FC = () => {
  const input = useRef<HTMLInputElement>(null);
  const { busy, upload } = useAvatarUpload();

  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        title="Alterar fotografia"
        className="absolute bottom-1 left-1 flex h-9 w-9 items-center justify-center rounded-full bg-white text-rz-ink shadow-rz-soft ring-1 ring-rz-line transition-colors hover:bg-rz-primary-soft"
        aria-label="Alterar fotografia"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={event => {
          void upload(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </>
  );
};
