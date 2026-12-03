import React, { useState } from 'react';
import {
  AlertTriangle,
  Key,
  Loader2,
  MoreHorizontal,
  UserMinus,
  UserPlus,
  Wrench,
} from 'lucide-react';
import ChangeAdminPasswordDialog from '@/components/admin/ChangeAdminPasswordDialog';
import RepairMixedAccountDialog from '@/components/admin/RepairMixedAccountDialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { companyInitials } from '@/lib/companyName';
import { QueryState } from '../sharing/QueryState';
import { useSuperAdminAction, useSuperAdmins } from '../../hooks/usePlatformTeam';
import { isMixedAccount, useProfileEmails } from '../../hooks/useProfileEmails';
import { superAdminService, type SuperAdmin } from '../../services/superAdminService';
import { ReauthDialog } from '../sharing/ReauthDialog';
import { MfaConfirmDialog } from './MfaConfirmDialog';
import { AddPlatformAdminDialog } from './AddPlatformAdminDialog';

const sinceText = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });

/** Super admin com o email da ficha (para detetar a conta misturada). */
type Person = SuperAdmin & { profileEmail?: string };

const AdminRow: React.FC<{
  admin: Person;
  busy: boolean;
  onRemove: (admin: SuperAdmin) => void;
  onPassword: (admin: Person) => void;
  onRepair: (admin: Person) => void;
}> = ({ admin, busy, onRemove, onPassword, onRepair }) => {
  const mixed = isMixedAccount(admin.email, admin.profileEmail);
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center">
      <span
        aria-hidden
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rz-primary-soft text-[12px] font-bold text-rz-primary"
      >
        {companyInitials(admin.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium" title={admin.name}>
          {admin.name}
          {admin.is_self && <span className="ml-2 text-xs text-muted-foreground">(você)</span>}
        </p>
        <p className="truncate text-xs text-muted-foreground" title={admin.email}>
          {admin.email}
        </p>
        {mixed && (
          <p className="flex items-center gap-1 text-xs text-amber-600">
            <AlertTriangle className="h-3 w-3" aria-hidden /> Conta misturada: a ficha usa{' '}
            {admin.profileEmail}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Desde {sinceText(admin.since)}
          {admin.added_by_name ? `, adicionado por ${admin.added_by_name}` : ''}
        </p>
      </div>
      <Badge
        variant="outline"
        className="self-start font-normal text-muted-foreground sm:self-center"
      >
        Segundo passo: {admin.mfa_enabled ? 'ativo' : 'desativado'}
      </Badge>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={busy || admin.is_self}
        title={
          admin.is_self ? 'Peça a outro super administrador para retirar o seu acesso.' : undefined
        }
        aria-label={`Retirar ${admin.name}`}
        onClick={() => onRemove(admin)}
      >
        <UserMinus className="mr-1.5 h-4 w-4" aria-hidden /> Retirar
      </Button>
      {!admin.is_self && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="self-start sm:self-center"
              aria-label={`Mais ações de ${admin.name}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onPassword(admin)}>
              <Key className="mr-2 h-4 w-4" aria-hidden /> Alterar palavra-passe
            </DropdownMenuItem>
            {mixed && (
              <DropdownMenuItem onSelect={() => onRepair(admin)}>
                <Wrench className="mr-2 h-4 w-4" aria-hidden /> Reparar conta misturada
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
};

/** Quem são os super administradores da plataforma, com adicionar e retirar (só super admin). */
export const PlatformTeamPanel: React.FC = () => {
  const admins = useSuperAdmins(true);
  const action = useSuperAdminAction();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<SuperAdmin | null>(null);
  const [password, setPassword] = useState<Person | null>(null);
  const [repair, setRepair] = useState<Person | null>(null);
  const profiles = useProfileEmails((admins.data ?? []).map(a => a.user_id));
  const list: Person[] = (admins.data ?? []).map(a => ({
    ...a,
    profileEmail: profiles.data?.get(a.user_id),
  }));

  const add = async (userId: string) => {
    const done = await action.run(
      () => superAdminService.add(userId),
      'Super administrador adicionado',
      admins.refetch
    );
    if (done) setAdding(false);
  };

  const remove = async () => {
    if (!removing) return;
    const done = await action.run(
      () => superAdminService.remove(removing.user_id),
      'Acesso retirado',
      admins.refetch
    );
    if (done) setRemoving(null);
  };

  return (
    <section
      aria-labelledby="platform-team"
      className="space-y-4 rounded-2xl border p-4 shadow-card"
    >
      <ReauthDialog
        open={action.reauthOpen}
        onDone={action.finishReauth}
        description="Alterar quem é super administrador exige um início de sessão recente. Por segurança, confirme que é você."
      />
      <MfaConfirmDialog open={action.codeOpen} onDone={action.finishCode} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="platform-team" className="text-lg font-semibold">
            Super administradores
          </h2>
          <p className="text-sm text-muted-foreground">
            Veem e gerem todas as empresas. O segundo passo (autenticador) é opcional.
          </p>
        </div>
        <Button type="button" variant="gold" onClick={() => setAdding(true)}>
          <UserPlus className="mr-2 h-4 w-4" aria-hidden /> Adicionar
        </Button>
      </div>
      <QueryState
        isLoading={admins.isLoading}
        error={admins.error}
        isEmpty={list.length === 0}
        emptyTitle="Sem super administradores"
        emptyHint="Não devia acontecer: contacte o suporte."
        onRetry={() => admins.refetch()}
      >
        <ul className="space-y-2">
          {list.map(admin => (
            <AdminRow
              key={admin.user_id}
              admin={admin}
              busy={action.pending}
              onRemove={setRemoving}
              onPassword={setPassword}
              onRepair={setRepair}
            />
          ))}
        </ul>
      </QueryState>

      <AddPlatformAdminDialog
        open={adding}
        busy={action.pending}
        onClose={() => setAdding(false)}
        onConfirm={add}
      />
      <ChangeAdminPasswordDialog
        admin={password}
        open={!!password}
        onOpenChange={open => !open && setPassword(null)}
      />
      <RepairMixedAccountDialog
        admin={
          repair
            ? {
                user_id: repair.user_id,
                name: repair.name,
                email: repair.profileEmail ?? repair.email,
                auth_email: repair.email,
              }
            : null
        }
        open={!!repair}
        onOpenChange={open => !open && setRepair(null)}
        onSuccess={() => {
          void admins.refetch();
          void profiles.refetch();
        }}
      />
      <AlertDialog
        open={!!removing}
        onOpenChange={next => !next && !action.pending && setRemoving(null)}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Retirar super administrador</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.name} deixa de ver todas as empresas. Continua a ter acesso às empresas que
              administra. Há sempre pelo menos um super administrador.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={action.pending}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={remove} disabled={action.pending}>
              {action.pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
              Retirar acesso
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
