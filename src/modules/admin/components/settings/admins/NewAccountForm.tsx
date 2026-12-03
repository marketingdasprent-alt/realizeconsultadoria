import React, { useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { InviteAdminInput } from '../../../hooks/usePlatformAdmins';

interface NewAccountFormProps {
  companyId: string;
  pending: boolean;
  onCancel: () => void;
  onInvite: (input: InviteAdminInput) => Promise<void>;
}

/** Conta nova de administrador (para quem ainda não tem conta na app): recebe os dados por email. */
export const NewAccountForm: React.FC<NewAccountFormProps> = ({
  companyId,
  pending,
  onCancel,
  onInvite,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const short = password.length > 0 && password.length < 8;
  const ready = !!companyId && email.trim() !== '' && password.length >= 8;

  return (
    <div className="space-y-3 rounded-xl p-3 ring-1 ring-rz-line">
      <p className="text-[13px] text-rz-muted">
        Cria uma conta nova de administrador desta empresa. A pessoa recebe os dados por email.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="new-account-name">Nome</Label>
        <Input id="new-account-name" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-account-email">Email *</Label>
        <Input
          id="new-account-email"
          type="email"
          autoComplete="off"
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-account-password">Palavra-passe inicial *</Label>
        <Input
          id="new-account-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Mínimo 8 caracteres"
        />
        {short && (
          <p className="text-[12px] text-destructive">
            A palavra-passe deve ter pelo menos 8 caracteres.
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onCancel} disabled={pending}>
          Voltar
        </Button>
        <Button
          variant="gold"
          className="ml-auto"
          disabled={pending || !ready}
          onClick={() => void onInvite({ name, email, password, companyId })}
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          Criar conta
        </Button>
      </div>
    </div>
  );
};
