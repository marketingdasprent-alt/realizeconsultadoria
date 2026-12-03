import React, { useMemo, useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CompanySelect } from '@/components/admin/CompanySelect';
import { useCompanyEmployeesWithAccount } from '../../../hooks/useCompanyMembership';
import {
  ADMIN_ROLE_OPTIONS,
  adminCandidates,
  type AdminRole,
} from '../../../lib/companyMembership';
import type { CompanyViewer } from '../../../lib/sharing';
import { NewAccountForm } from './NewAccountForm';
import type { InviteAdminInput } from '../../../hooks/usePlatformAdmins';

interface NewAdminDialogProps {
  open: boolean;
  companies: readonly { id: string; name: string }[];
  viewersOf: (companyId: string) => readonly CompanyViewer[];
  pending: boolean;
  onClose: () => void;
  onAdd: (companyId: string, userId: string, role: AdminRole) => Promise<boolean>;
  onInvite: (input: InviteAdminInput) => Promise<boolean>;
}

/** Novo administrador: escolhe-se a empresa e um colaborador dela que já tem conta. */
export const NewAdminDialog: React.FC<NewAdminDialogProps> = ({
  open,
  companies,
  viewersOf,
  pending,
  onClose,
  onAdd,
  onInvite,
}) => {
  const [companyId, setCompanyId] = useState(companies.length === 1 ? companies[0].id : '');
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<AdminRole>('admin');
  const [newAccount, setNewAccount] = useState(false);
  const employees = useCompanyEmployeesWithAccount(companyId);
  const candidates = useMemo(
    () => (companyId ? adminCandidates(employees.data ?? [], viewersOf(companyId)) : []),
    [companyId, employees.data, viewersOf]
  );

  const close = () => {
    if (pending) return;
    setUserId('');
    setNewAccount(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={next => !next && close()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo administrador</DialogTitle>
          <DialogDescription>
            Escolha a empresa e o colaborador. Ele entra com a conta que já tem.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-admin-company">Empresa</Label>
            <CompanySelect
              id="new-admin-company"
              companies={companies}
              value={companyId}
              onChange={value => {
                setCompanyId(value);
                setUserId('');
              }}
              placeholder="Escolher a empresa"
              aria-label="Empresa"
            />
          </div>

          {newAccount ? (
            <NewAccountForm
              companyId={companyId}
              pending={pending}
              onCancel={() => setNewAccount(false)}
              onInvite={async input => {
                if (await onInvite(input)) close();
              }}
            />
          ) : (
            <>
              <div className="space-y-1.5">
                <Label>Colaborador</Label>
                <Select value={userId} onValueChange={setUserId} disabled={!companyId}>
                  <SelectTrigger aria-label="Colaborador">
                    <SelectValue
                      placeholder={
                        !companyId
                          ? 'Escolha primeiro a empresa'
                          : employees.isLoading
                            ? 'A carregar…'
                            : candidates.length === 0
                              ? 'Sem colaboradores com conta disponíveis'
                              : 'Escolher um colaborador'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map(c => (
                      <SelectItem key={c.userId} value={c.userId}>
                        {c.name} · {c.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Papel</Label>
                <Select value={role} onValueChange={value => setRole(value as AdminRole)}>
                  <SelectTrigger aria-label="Papel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADMIN_ROLE_OPTIONS.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[12px] text-rz-muted">
                  {ADMIN_ROLE_OPTIONS.find(option => option.value === role)?.hint}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  className="text-[12.5px] font-semibold text-rz-primary hover:underline disabled:opacity-50"
                  onClick={() => setNewAccount(true)}
                  disabled={!companyId}
                >
                  A pessoa ainda não tem conta?
                </button>
                <Button
                  variant="gold"
                  className="ml-auto"
                  disabled={pending || !companyId || !userId}
                  onClick={async () => {
                    if (await onAdd(companyId, userId, role)) close();
                  }}
                >
                  {pending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  Adicionar
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
