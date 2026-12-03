import React, { useState } from 'react';
import { Loader2, Plus, UserMinus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CompanySelect } from '@/components/admin/CompanySelect';
import {
  ADMIN_ROLE_OPTIONS,
  LAST_ADMIN_RULE,
  type AdminRole,
} from '../../../lib/companyMembership';
import type { AdminRow } from '../../../lib/adminsTable';

interface AdminCompaniesDialogProps {
  row: AdminRow | null;
  /** As empresas que eu posso gerir (para juntar). */
  companies: readonly { id: string; name: string }[];
  pending: boolean;
  onClose: () => void;
  onAdd: (companyId: string, role: AdminRole) => Promise<void>;
  onRemove: (companyId: string) => Promise<void>;
}

/** As empresas que uma pessoa administra ou gere: retirar de uma, ou juntar outra. */
export const AdminCompaniesDialog: React.FC<AdminCompaniesDialogProps> = ({
  row,
  companies,
  pending,
  onClose,
  onAdd,
  onRemove,
}) => {
  const [companyId, setCompanyId] = useState('');
  const [role, setRole] = useState<AdminRole>('admin');
  const taken = new Set(row?.memberships.map(m => m.companyId));
  const free = companies.filter(c => !taken.has(c.id));

  return (
    <Dialog open={!!row} onOpenChange={open => !open && !pending && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Empresas de {row?.name}</DialogTitle>
          <DialogDescription>
            {row?.isSuper
              ? 'É da equipa da plataforma: vê todas as empresas.'
              : 'As empresas que administra ou gere.'}
          </DialogDescription>
        </DialogHeader>

        {row && row.memberships.length > 0 && (
          <ul className="divide-y divide-rz-line rounded-xl ring-1 ring-rz-line">
            {row.memberships.map(m => (
              <li key={m.companyId} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                  {m.companyName}
                </span>
                <span className="text-[12px] text-rz-muted">
                  {m.role === 'gestor' ? 'Gestor' : 'Administrador'}
                </span>
                {m.removable ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending || m.lastAdmin}
                    title={m.lastAdmin ? LAST_ADMIN_RULE : undefined}
                    onClick={() => void onRemove(m.companyId)}
                    aria-label={`Retirar de ${m.companyName}`}
                  >
                    <UserMinus className="h-4 w-4" />
                  </Button>
                ) : (
                  <span className="text-[11.5px] text-rz-muted">Plataforma</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {row?.memberships.some(m => m.lastAdmin) && (
          <p className="text-[12px] text-rz-muted">{LAST_ADMIN_RULE}</p>
        )}

        {row && !row.isSuper && free.length > 0 && (
          <div className="space-y-2 rounded-xl p-3 ring-1 ring-rz-line">
            <p className="text-[13px] font-semibold">Juntar outra empresa</p>
            <p className="text-[12px] text-rz-muted">
              Só dá nas empresas onde a pessoa tem ficha de colaborador ativa.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <CompanySelect
                companies={free}
                value={companyId}
                onChange={setCompanyId}
                placeholder="Escolher a empresa"
                aria-label="Empresa a juntar"
                className="sm:flex-1"
              />
              <Select value={role} onValueChange={value => setRole(value as AdminRole)}>
                <SelectTrigger className="sm:w-[150px]" aria-label="Papel na empresa">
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
              <Button
                variant="gold"
                disabled={pending || !companyId}
                onClick={async () => {
                  await onAdd(companyId, role);
                  setCompanyId('');
                }}
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Juntar
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
