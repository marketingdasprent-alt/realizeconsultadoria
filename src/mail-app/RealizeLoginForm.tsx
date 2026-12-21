import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { ForgotPasswordPanel } from '@/components/auth/ForgotPasswordPanel';
import { authService } from '@/modules/auth/services/authService';

const INPUT =
  'h-11 w-full rounded-2xl bg-rz-canvas pl-10 text-[14px] outline-none ring-1 ring-rz-line focus:ring-2 focus:ring-rz-primary disabled:opacity-60';

/** Mensagem para a pessoa (nunca o texto técnico do servidor). Igual à entrada do Realize. */
const realizeLoginError = (message: string) =>
  message.includes('Invalid login credentials')
    ? 'Email ou palavra-passe incorretos.'
    : message.includes('Email not confirmed')
      ? 'Email ainda não confirmado. Fale com os RH.'
      : 'Não foi possível entrar. Tente outra vez.';

/**
 * Entrar na app de email com a conta do Realize (o mesmo email e palavra-passe do Realize).
 * Depois de entrar, a pessoa vê só o Email, com as caixas que já tem no Realize.
 */
export const RealizeLoginForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error: signInError } = await authService.login(email, password);
    // Com sucesso, a sessão nova chega à app sozinha (onAuthStateChange) e abre o Email.
    if (signInError) {
      setError(realizeLoginError((signInError as { message?: string }).message ?? ''));
      setBusy(false);
    }
  };

  if (forgot) return <ForgotPasswordPanel initialEmail={email} onBack={() => setForgot(false)} />;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <h1 className="text-[24px] font-extrabold">Entrar</h1>
        <p className="mt-1 text-[14px] text-rz-muted">
          Com o email e a palavra-passe da sua conta Realize.
        </p>
      </div>
      <label className="relative block">
        <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rz-muted" />
        <input
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={event => setEmail(event.target.value)}
          placeholder="o.seu@email.pt"
          className={`${INPUT} pr-3`}
          disabled={busy}
          aria-label="Email"
        />
      </label>
      <label className="relative block">
        <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rz-muted" />
        <input
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          required
          value={password}
          onChange={event => setPassword(event.target.value)}
          placeholder="Palavra-passe"
          className={`${INPUT} pr-11`}
          disabled={busy}
          aria-label="Palavra-passe"
        />
        <button
          type="button"
          onClick={() => setShowPassword(value => !value)}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-rz-muted hover:text-rz-ink"
          aria-label={showPassword ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </label>
      {error && (
        <p role="alert" className="rounded-2xl bg-rose-50 px-3 py-2 text-[13px] text-rose-700">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setForgot(true)}
          className="text-[13px] font-semibold text-rz-primary"
        >
          Esqueceu a palavra-passe?
        </button>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-rz-primary text-[15px] font-bold text-white shadow-rz-soft hover:bg-rz-primary/90 disabled:opacity-60"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Entrar
      </button>
    </form>
  );
};
