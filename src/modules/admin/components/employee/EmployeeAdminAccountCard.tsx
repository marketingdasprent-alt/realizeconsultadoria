import React from 'react';
import { Loader2, Unlink } from 'lucide-react';
import { useEmployeeAdminAccount } from '../../hooks/useEmployeeAdminAccount';
import type { AdminAccount } from '../../lib/adminLink';
import { PersonAvatar } from '../requests/requestStyles';
import { FileSection } from './files/FileRow';
import { EmployeeAdminStatus } from './EmployeeAdminStatus';

interface EmployeeAdminAccountCardProps {
  employee: {
    id: string;
    name: string;
    user_id: string | null;
    admin_user_id?: string | null;
    position?: string | null;
    is_active?: boolean | null;
  };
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
 * Ficha do colaborador → Acesso de administrador (só super admins), só de leitura: o acesso vem
 * da função da ficha (docs/permissoes-por-funcao.md). Contas de admin à parte que ainda estejam
 * ligadas mostram-se só para Desligar.
 */
export const EmployeeAdminAccountCard: React.FC<EmployeeAdminAccountCardProps> = ({
  employee,
  onChanged,
}) => {
  const account = useEmployeeAdminAccount(employee, onChanged);
  if (!account.isSuperAdmin) return null;

  return (
    <div className="mt-4">
      <FileSection
        title="Acesso de administrador"
        description="Vem da função: se a função da ficha tem permissões, a pessoa entra no admin com o mesmo login da app."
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
        ) : (
          <EmployeeAdminStatus employee={employee} />
        )}
      </FileSection>
    </div>
  );
};
