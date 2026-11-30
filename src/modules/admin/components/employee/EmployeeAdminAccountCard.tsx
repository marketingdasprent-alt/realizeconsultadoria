import React from 'react';
import { Loader2, Unlink } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useEmployeeAdminAccount } from '../../hooks/useEmployeeAdminAccount';
import type { AdminAccount } from '../../lib/adminLink';
import { PersonAvatar } from '../requests/requestStyles';
import { FileSection } from './files/FileRow';
import { EmployeeAdminAccessForm } from './EmployeeAdminAccessForm';

interface EmployeeAdminAccountCardProps {
  employee: { id: string; name: string; user_id: string | null; admin_user_id?: string | null };
  onChanged: () => void;
}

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
 * Ficha do colaborador → Acesso de administrador (só super admins): "É administrador" na própria
 * conta do colaborador (mesmo login, docs/admin-na-ficha.md). Ligar contas de admin à parte deixou
 * de estar no ecrã (pedido do Thiago, 30/11); as que já estão ligadas mostram-se só para Desligar,
 * porque enquanto houver uma ligada o "É administrador" não se pode usar.
 */
export const EmployeeAdminAccountCard: React.FC<EmployeeAdminAccountCardProps> = ({
  employee,
  onChanged,
}) => {
  const account = useEmployeeAdminAccount(employee, onChanged);
  const { user } = useAuth();
  if (!account.isSuperAdmin) return null;

  const isSelf = !!user?.id && user.id === employee.user_id;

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
              Esta ficha usa uma conta de admin à parte, com outro email. Desligue-a para passar a
              usar o mesmo login da app.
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
          </div>
        ) : employee.user_id ? (
          <EmployeeAdminAccessForm employee={employee} isSelf={isSelf} onChanged={onChanged} />
        ) : (
          <p className="rounded-2xl bg-rz-canvas px-3 py-2.5 text-[13px] text-rz-muted">
            Este colaborador ainda não tem conta na app. Crie-a primeiro para lhe dar acesso de
            administrador.
          </p>
        )}
      </FileSection>
    </div>
  );
};
