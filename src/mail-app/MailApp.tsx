import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { lazyRetry as lazy } from '@/lib/lazy-retry';
import { isReaderWindow } from '@/modules/webmail/lib/readerWindow';
import type { Session } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, useSearchParams } from 'react-router-dom';
import { ThemeProvider } from 'next-themes';
import { Headset, Loader2, LogOut, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { toast } from '@/hooks/use-toast';
import { createAccountWatcher } from '@/lib/account-change';
import { clearAllDeviceData } from '@/lib/device-cache';
import { resetSessionMemory } from '@/lib/session-memory';
import { supabase } from '@/integrations/supabase/client';
import { NewMailPopup } from '@/modules/webmail/components/NewMailPopup';
import { mailAppExchange, mailAppLoginPosto } from '@/modules/webmail/services/mailAppLogin';
import { PushPrompt } from '@/modules/workspace/components/PushPrompt';
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from '@/modules/workspace/context/workspaceContext';
import { useRzTheme } from '@/modules/workspace/hooks/useRzTheme';
import { MfaGate } from '@/modules/auth/components/MfaGate';
import { MailLoginPage } from './MailLoginPage';
import { DesktopMailNotices } from './DesktopMailNotices';
import { OfflineMailSync } from './OfflineMailSync';
import { UnreadTitle } from './UnreadTitle';

const WebmailPage = lazy(() => import('@/modules/webmail/pages/WebmailPage'));
const SupportPage = lazy(() => import('@/modules/support/pages/SupportPage'));

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 } },
});

const Spinner = () => (
  <div className="flex h-[100dvh] items-center justify-center bg-rz-canvas">
    <Loader2 className="h-7 w-7 animate-spin text-rz-primary" />
  </div>
);

/** Conta de um posto de email (criado no admin): só tem o Email, com as caixas que o admin escolheu. */
const isPosto = (session: Session) => session.user.app_metadata?.posto === true;

/** Conta criada pela própria app de email (a caixa é a conta). */
const isMailOnly = (session: Session | null) => session?.user.app_metadata?.mail_only === true;

/** Conta do Realize (entrou com o email e a palavra-passe do Realize): aqui vê só o Email. */
const isRealizeAccount = (session: Session) => !isMailOnly(session) && !isPosto(session);

const EMPTY_USER: WorkspaceContextValue['user'] = {
  userId: '',
  employeeId: '',
  companyId: '',
  name: '',
  email: '',
  position: null,
  department: null,
  companyName: null,
  phone: null,
  hireDate: null,
};

/** Antes de entrar: a página de entrada precisa do contexto (descobre servidores sem sessão). */
const LOGIN_CONTEXT: WorkspaceContextValue = {
  user: EMPTY_USER,
  basePath: '',
  isPreview: false,
  mailOnly: true,
  onLogout: () => undefined,
  onChangePassword: () => undefined,
};

/** O email: barra de cima (nome da app, caixa, Sair) e o Webmail inteiro por baixo. */
const MailShell: React.FC<{ session: Session }> = ({ session }) => {
  const posto = isPosto(session);
  const realize = isRealizeAccount(session);
  // Num posto a "caixa" é o nome do posto (a conta interna não é um endereço); numa conta do
  // Realize é o email com que entrou.
  const mailbox = posto
    ? String(session.user.user_metadata?.name ?? 'Posto')
    : realize
      ? (session.user.email ?? '')
      : String(session.user.app_metadata?.mailbox ?? '');
  // Email ou Suporte (no endereço: ?v=suporte&t=<ticket>). Os avisos do suporte chegam com
  // /?suporte=<ticket>: abre esse ticket.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const ticket = params.get('suporte');
    if (ticket) setParams({ v: 'suporte', t: ticket }, { replace: true });
  }, [params, setParams]);
  // Postos e contas do Realize só têm o Email (o suporte das contas do Realize é no Realize).
  const withSupport = !posto && !realize;
  const view =
    withSupport && (params.get('v') === 'suporte' || params.get('suporte')) ? 'support' : 'mail';
  const tab = (active: boolean) =>
    cn(
      'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold transition-colors',
      active ? 'bg-rz-ink text-white' : 'text-rz-muted hover:bg-rz-canvas hover:text-rz-ink'
    );
  const value: WorkspaceContextValue = useMemo(
    () => ({
      user: {
        ...EMPTY_USER,
        userId: session.user.id,
        name: String(session.user.user_metadata?.name ?? mailbox),
        email: mailbox,
      },
      basePath: '',
      isPreview: false,
      mailOnly: true,
      aiWriting: realize,
      tasksFromMail: realize,
      posto,
      onLogout: () => void supabase.auth.signOut(),
      onChangePassword: () => undefined,
    }),
    [session.user, mailbox, posto, realize]
  );
  return (
    <WorkspaceContext.Provider value={value}>
      <div className="flex h-[100dvh] flex-col bg-rz-canvas">
        {!isReaderWindow() && (
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-rz-line bg-white px-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rz-primary text-white">
              <Mail className="h-5 w-5" />
            </span>
            <span className="hidden text-[16px] font-extrabold sm:inline">Realize Mail</span>
            <nav className="ml-2 flex items-center gap-1">
              <button type="button" className={tab(view === 'mail')} onClick={() => setParams({})}>
                <Mail className="h-4 w-4" /> Email
              </button>
              {withSupport && (
                <button
                  type="button"
                  className={tab(view === 'support')}
                  onClick={() => setParams({ v: 'suporte' })}
                >
                  <Headset className="h-4 w-4" /> Suporte
                </button>
              )}
            </nav>
            <span className="ml-auto hidden truncate text-[13px] text-rz-muted sm:block">
              {mailbox}
            </span>
            <button
              type="button"
              onClick={value.onLogout}
              className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-rz-muted hover:bg-rz-canvas hover:text-rz-ink sm:ml-0"
            >
              <LogOut className="h-4 w-4" /> Sair
            </button>
          </header>
        )}
        {/* Avisos desligados neste aparelho: convite no topo (sem eles não chega nenhum aviso de email) */}
        <PushPrompt installHref={null} className="mx-3 mt-3" />
        <NewMailPopup />
        <UnreadTitle />
        {/* App de Windows: aviso do Windows por email novo, com quem enviou e o assunto */}
        <DesktopMailNotices />
        {/* Cópia dos emails no computador (só a app de Windows; nunca num posto partilhado) */}
        <OfflineMailSync enabled={!posto} />
        <main className="min-h-0 flex-1">
          <Suspense fallback={<Spinner />}>
            {view === 'support' ? <SupportPage /> : <WebmailPage />}
          </Suspense>
        </main>
      </div>
    </WorkspaceContext.Provider>
  );
};

const MailAppContent: React.FC = () => {
  // Cores, letra e tokens da Realize (classe rz-theme no <html>, também nos diálogos)
  useRzTheme();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    // Regresso da Microsoft: ?login=<código> troca-se pela sessão (e sai do endereço)
    const params = new URLSearchParams(window.location.search);
    const code = params.get('login');
    const motivo = params.get('motivo');
    // Link de um posto de email (?posto=<código>): sai do endereço e entra no posto
    const postoToken = params.get('posto');
    if (code || motivo || postoToken) window.history.replaceState(null, '', '/');
    if (motivo)
      toast({
        title: 'A Microsoft não deixou entrar',
        description:
          motivo === 'cancelado'
            ? 'Cancelou a entrada.'
            : motivo === 'desligado'
              ? 'O acesso desta caixa foi desligado. Fale com a Realize.'
              : 'Tente outra vez.',
        variant: 'destructive',
      });
    // Outra conta neste separador (ou a sessão a terminar): a cache e a memória da anterior saem.
    const watchAccount = createAccountWatcher(newUserId => {
      void queryClient.cancelQueries();
      queryClient.clear();
      // Também o que a conta anterior guardou no aparelho (caixas, chat IA…), poupando a nova.
      clearAllDeviceData(newUserId);
      resetSessionMemory();
    });
    void (async () => {
      if (code) {
        const error = await mailAppExchange(code);
        if (error)
          toast({ title: 'Não foi possível entrar', description: error, variant: 'destructive' });
      }
      if (postoToken) {
        const error = await mailAppLoginPosto(postoToken);
        if (error)
          toast({ title: 'Não foi possível entrar', description: error, variant: 'destructive' });
      }
      // Serve a sessão da própria caixa, de um posto ou da conta do Realize (só com o Email)
      const { data } = await supabase.auth.getSession();
      watchAccount(data.session?.user.id ?? null);
      setSession(data.session);
    })();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      watchAccount(next?.user.id ?? null);
      setSession(next);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <Spinner />;
  if (!session)
    return (
      <WorkspaceContext.Provider value={LOGIN_CONTEXT}>
        <MailLoginPage />
      </WorkspaceContext.Provider>
    );
  // Conta do Realize com confirmação em dois passos: pede o código antes de abrir o Email.
  if (isRealizeAccount(session))
    return (
      <MfaGate key={session.user.id}>
        <MailShell session={session} />
      </MfaGate>
    );
  return <MailShell key={session.user.id} session={session} />;
};

export const MailApp: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="rz.theme"
      disableTransitionOnChange
    >
      <TooltipProvider>
        <Toaster />
        <BrowserRouter>
          <MailAppContent />
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);
