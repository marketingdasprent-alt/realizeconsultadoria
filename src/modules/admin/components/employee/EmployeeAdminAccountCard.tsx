import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Link2, Loader2, Unlink } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { ROUTES } from '@/lib/constants';
import { useEmployeeAdminAccount } from '../../hooks/useEmployeeAdminAccount';
import type { AdminAccount } from '../../lib/adminLink';
import { PersonAvatar } from '../requests/requestStyles';
import { FileSection } from './files/FileRow';
import { EmployeeAdminAccessForm } from './EmployeeAdminAccessForm';

interface EmployeeAdminAccountCardProps {
  employee: { id: string; name: string; user_id: string | null; admin_user_id?: string | null };
  onChanged: () => void;
}

const PRIMARY =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-rz-primary px-4 text-[13px] font-bold text-white disabled:opacity-50';

const AccountRow: React.FC<{ account: AdminAccount; children: React.ReactNode }> = ({
  account,
  children,
}) => (
  <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-rz-canvas px-3 py-2.5">
    <PersonAvatar name={account.name} url={null} />
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[14px] font-semibold">{account.name}</span>
      <span className="block truncate text-[12.5px] text-rz-muted">{account.email}</span>
    </span>
    {children}
  </div>
);

/**
 * Ficha do colaborador → Acesso de administrador (só super admins). O normal é marcar
 * "É administrador" na própria conta do colaborador (mesmo login, docs/admin-na-ficha.md). Quem já
 * tem uma conta de admin à parte, com outro email, continua a poder ligá-la aqui.
 */
export const EmployeeAdminAccountCard: React.FC<EmployeeAdminAccountCardProps> = ({
  employee,
  onChanged,
}) => {
  const account = useEmployeeAdminAccount(employee, onChanged);
  const { user } = useAuth();
  const [choice, setChoice] = useState('');
  if (!account.isSuperAdmin) return null;

  const isSelf = !!user?.id && user.id === employee.user_id;

  const linkOther = (
    <div className="space-y-3">
      {account.suggestion && (
        <AccountRow account={account.suggestion}>
          <span className="text-[12px] font-semibold text-amber-700">
            Parece ser a mesma pessoa
          </span>
          <button
            type="button"
            onClick={() => void account.link(account.suggestion!.userId)}
            disabled={account.isSaving}
            className={PRIMARY}
          >
            <Link2 className="h-4 w-4" /> Ligar
          </button>
        </AccountRow>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={choice} onValueChange={setChoice}>
          <SelectTrigger
            aria-label="Conta de admin para ligar"
            className="h-10 min-w-0 flex-1 basis-64 rounded-full border-rz-line text-[13.5px]"
          >
            <SelectValue
              placeholder={
                account.options.length ? 'Escolher a conta de admin…' : 'Sem contas livres'
              }
            />
          </SelectTrigger>
          <SelectContent>
            {account.options.map(option => (
              <SelectItem key={option.userId} value={option.userId}>
                {option.name} · {option.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          onClick={() => void account.link(choice)}
          disabled={!choice || account.isSaving}
          className={PRIMARY}
        >
          {account.isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Link2 className="h-4 w-4" />
          )}
          Ligar
        </button>
      </div>
      <p className="px-1 text-[12.5px] text-rz-muted">
        As contas de admin à parte criam-se em{' '}
        <Link to={`${ROUTES.ADMIN.SETTINGS}?tab=access`} className="font-semibold text-rz-primary">
          Definições → Acessos
        </Link>
        .
      </p>
    </div>
  );

  return (
    <div className="mt-4">
      <FileSection
        title="Acesso de administrador"
        description="Dá acesso ao admin com o mesmo login da app. A pessoa passa do Workspace para o admin (e ao contrário) pelo botão do topo, sem voltar a pôr a palavra-passe."
      >
        {account.isLoading ? (
          <Loader2 className="mx-auto my-6 h-6 w-6 animate-spin text-rz-primary" />
        ) : account.linked ? (
          <div className="space-y-2">
            <p className="px-1 text-[12.5px] text-rz-muted">
              Usa uma conta de admin à parte, ligada a esta ficha:
            </p>
            <AccountRow account={account.linked}>
              <button
                type="button"
                onClick={() => void account.link(null)}
                disabled={account.isSaving}
                className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-rz-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                <Unlink className="h-3.5 w-3.5" /> Desligar
              </button>
            </AccountRow>
            {!employee.user_id && (
              <p className="px-1 text-[12.5px] text-rz-muted">
                Ainda não tem conta na app: o botão "Ir para Workspace" aparece quando a tiver.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {employee.user_id ? (
              <EmployeeAdminAccessForm employee={employee} isSelf={isSelf} onChanged={onChanged} />
            ) : (
              <p className="rounded-2xl bg-rz-canvas px-3 py-2.5 text-[13px] text-rz-muted">
                Este colaborador ainda não tem conta na app. Crie-a primeiro para lhe dar acesso de
                administrador.
              </p>
            )}
            {!account.sameAccount && (
              <details className="group rounded-2xl px-1">
                <summary className="cursor-pointer py-1 text-[12.5px] font-semibold text-rz-muted hover:text-rz-ink">
                  Já tem uma conta de admin à parte, com outro email?
                </summary>
                <div className="pt-2">{linkOther}</div>
              </details>
            )}
          </div>
        )}
      </FileSection>
    </div>
  );
};
