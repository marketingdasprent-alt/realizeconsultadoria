import React, { useState } from 'react';
import { Inbox, UserRound } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { BrandMark } from '@/modules/workspace/components/BrandMark';
import { ConnectMailDialog } from '@/modules/webmail/components/ConnectMailDialog';
import { ProviderGrid } from '@/modules/webmail/components/ProviderGrid';
import type { MailProvider } from '@/modules/webmail/lib/providers';
import { mailAppLoginImap, mailAppLoginMicrosoft } from '@/modules/webmail/services/mailAppLogin';
import { RealizeLoginForm } from './RealizeLoginForm';

type Mode = 'realize' | 'mailbox';
const MODE_KEY = 'rz.mail.login-mode';

const readMode = (): Mode => {
  try {
    return window.localStorage.getItem(MODE_KEY) === 'mailbox' ? 'mailbox' : 'realize';
  } catch {
    return 'realize';
  }
};

const SWITCH =
  'inline-flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-[13.5px] font-semibold text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/25';

/**
 * Entrar na app de email, de uma de duas formas:
 * - com a conta do Realize (o mesmo email e palavra-passe): vê só o Email, com as suas caixas;
 * - com a própria caixa (IMAP com a palavra-passe dela, ou Microsoft): a caixa é a conta.
 * A escolha fica guardada neste aparelho.
 */
export const MailLoginPage: React.FC = () => {
  const [mode, setModeState] = useState<Mode>(readMode);
  const [provider, setProvider] = useState<MailProvider | null>(null);
  const setMode = (next: Mode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(MODE_KEY, next);
    } catch {
      // Sem armazenamento: a escolha fica só nesta visita.
    }
  };

  const fail = (message: string) =>
    toast({ title: 'Não foi possível entrar', description: message, variant: 'destructive' });

  if (mode === 'realize')
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-rz-aurora px-4 py-10 font-jakarta text-rz-ink">
        <BrandMark subtitle="Mail" className="mb-8" />
        <main className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-rz-soft sm:p-8">
          <RealizeLoginForm />
        </main>
        <button type="button" onClick={() => setMode('mailbox')} className={`${SWITCH} mt-6`}>
          <Inbox className="h-4 w-4" /> Entrar com a caixa de email
        </button>
      </div>
    );

  return (
    <div className="relative h-[100dvh]">
      <ProviderGrid onPick={setProvider} />
      {/* Em baixo: no telemóvel a grelha já deixa espaço livre no fim (não tapa o título) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-4">
        <button
          type="button"
          onClick={() => setMode('realize')}
          className={`${SWITCH} pointer-events-auto shadow-rz-pop`}
        >
          <UserRound className="h-4 w-4" /> Entrar com a conta Realize
        </button>
      </div>
      <ConnectMailDialog
        provider={provider}
        onClose={() => setProvider(null)}
        onSwitch={setProvider}
        onOAuth={async picked => {
          const error = await mailAppLoginMicrosoft(picked.key);
          if (error) fail(error);
        }}
        onImap={async input => {
          const error = await mailAppLoginImap(input);
          if (error) {
            fail(error);
            return false;
          }
          return true;
        }}
      />
    </div>
  );
};
