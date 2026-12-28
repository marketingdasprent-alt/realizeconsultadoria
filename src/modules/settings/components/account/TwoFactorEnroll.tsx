import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { MfaCodeForm } from '@/modules/auth/components/MfaCodeForm';
import { groupSecret, qrSource } from '@/modules/auth/lib/mfa';
import type { Enrollment } from '@/modules/auth/services/mfaService';
import { IconButton, SettingsButton } from '../controls';

/** O formulário do código, com o botão à medida das Definições. */
export const CODE_FORM =
  '[&_[type=submit]]:h-9 [&_[type=submit]]:rounded-lg [&_[type=submit]]:px-4 [&_[type=submit]]:text-[15px] [&_[type=submit]]:font-semibold';

interface TwoFactorEnrollProps {
  enrollment: Enrollment;
  onConfirm: (code: string) => Promise<string | null>;
  onCancel: () => void;
}

/** Ligar os dois passos: ler o QR (ou copiar a chave) e escrever o código que a app mostra. */
export const TwoFactorEnroll: React.FC<TwoFactorEnrollProps> = ({
  enrollment,
  onConfirm,
  onCancel,
}) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      setCopied(true);
    } catch {
      toast({ title: 'Não foi possível copiar', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6 py-4">
      <div>
        <h3 className="font-semibold">1. Leia o código QR com a app</h3>
        <img
          src={qrSource(enrollment.qrCode)}
          alt="Código QR para configurar a app de autenticação"
          className="mt-3 h-44 w-44 rounded-lg bg-[#fff] p-2"
        />
        <p className="mt-3 text-[13px] leading-5 text-rz-muted">
          Não consegue ler? Introduza esta chave na app:
        </p>
        <div className="mt-1 flex items-center gap-2">
          <code className="min-w-0 break-all text-[13px] font-semibold tracking-wide">
            {groupSecret(enrollment.secret)}
          </code>
          <IconButton
            icon={copied ? Check : Copy}
            label={copied ? 'Chave copiada' : 'Copiar a chave'}
            onClick={() => void copy()}
          />
        </div>
        <p className="mt-1 text-[13px] leading-5 text-rz-muted">
          Guarde esta chave num sítio seguro. Se perder o telemóvel, a equipa da Realize tem de
          repor a confirmação da sua conta.
        </p>
      </div>
      <div>
        <h3 className="mb-3 font-semibold">2. Introduza o código que a app mostra</h3>
        <MfaCodeForm
          submitLabel="Confirmar e ativar"
          onSubmit={onConfirm}
          autoFocus={false}
          className={CODE_FORM}
        >
          <SettingsButton onClick={onCancel}>Cancelar</SettingsButton>
        </MfaCodeForm>
      </div>
    </div>
  );
};
