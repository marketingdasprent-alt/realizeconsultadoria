import React, { useContext } from 'react';
import { ShieldCheck } from 'lucide-react';
import { MfaCodeForm } from '@/modules/auth/components/MfaCodeForm';
import { WorkspaceContext } from '@/modules/workspace/context/workspaceContext';
import { useTwoFactor } from '../../hooks/useTwoFactor';
import { SettingsButton } from '../controls';
import { LoadError, Row } from '../primitives';
import { CODE_FORM, TwoFactorEnroll } from './TwoFactorEnroll';

/** Linha "Confirmação em dois passos" e o que se abre por baixo ao ligar ou desligar. */
export const TwoFactor: React.FC = () => {
  // A conta só de administrador não tem a área do colaborador: aí não há pré-visualização.
  const isPreview = useContext(WorkspaceContext)?.isPreview ?? false;
  const { view, busy, load, start, cancel, confirm, disable, askToDisable } =
    useTwoFactor(isPreview);

  if (view.kind === 'error')
    return <LoadError what="a confirmação em dois passos" onRetry={() => void load()} />;

  return (
    <>
      <Row
        icon={ShieldCheck}
        className="items-start [&>svg]:mt-[3px]"
        title={
          <>
            Confirmação em dois passos
            {view.kind === 'on' && (
              <span className="ml-2 text-[13px] text-emerald-700 dark:text-emerald-400">Ativa</span>
            )}
          </>
        }
        detail={
          view.kind === 'on'
            ? 'A entrada pede o código da app, depois da palavra-passe. Se perder o telemóvel, a equipa da Realize tem de repor a confirmação da sua conta.'
            : 'A entrada passa a pedir também um código de 6 dígitos de uma app de autenticação (Google Authenticator, Microsoft Authenticator, Authy). Recomendado para quem administra.'
        }
      >
        {(view.kind === 'off' || view.kind === 'loading') && (
          <SettingsButton
            onClick={() => void start()}
            isPending={busy || view.kind === 'loading'}
            aria-label="Ativar a confirmação em dois passos"
          >
            Ativar
          </SettingsButton>
        )}
        {view.kind === 'on' && !view.disabling && (
          <SettingsButton
            onClick={() => askToDisable(true)}
            aria-label="Desativar a confirmação em dois passos"
          >
            Desativar
          </SettingsButton>
        )}
      </Row>
      {view.kind === 'enrolling' && (
        <TwoFactorEnroll
          enrollment={view.enrollment}
          onConfirm={code => confirm(view.enrollment.factorId, code)}
          onCancel={() => void cancel(view.enrollment.factorId)}
        />
      )}
      {view.kind === 'on' && view.disabling && (
        <div className="py-4">
          <p className="mb-3 font-semibold">Introduza o código da app para desativar</p>
          <MfaCodeForm
            tone="danger"
            submitLabel="Desativar"
            onSubmit={code => disable(view.factorId, code)}
            className={CODE_FORM}
          >
            <SettingsButton onClick={() => askToDisable(false)}>Cancelar</SettingsButton>
          </MfaCodeForm>
        </div>
      )}
    </>
  );
};
