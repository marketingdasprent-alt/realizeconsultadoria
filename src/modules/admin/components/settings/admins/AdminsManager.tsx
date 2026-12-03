import React, { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CompanySelect } from '@/components/admin/CompanySelect';
import ChangeAdminPasswordDialog from '@/components/admin/ChangeAdminPasswordDialog';
import RepairMixedAccountDialog from '@/components/admin/RepairMixedAccountDialog';
import DeleteConfirmDialog from '@/components/admin/DeleteConfirmDialog';
import { useToast } from '@/hooks/use-toast';
import { useAdminsOverview } from '../../../hooks/useAdminsOverview';
import { useMembershipAction } from '../../../hooks/useCompanyMembership';
import { usePlatformAdmins } from '../../../hooks/usePlatformAdmins';
import { filterAdminRows, type AdminRow, type PlatformAdmin } from '../../../lib/adminsTable';
import { companyMembershipService } from '../../../services/companyMembershipService';
import { QueryState } from '../../sharing/QueryState';
import { ReauthDialog } from '../../sharing/ReauthDialog';
import { AdminCompaniesDialog } from './AdminCompaniesDialog';
import { ADMIN_GRID, AdminRowItem } from './AdminRowItem';
import { NewAdminDialog } from './NewAdminDialog';

interface AdminsManagerProps {
  /** As empresas que posso gerir (rz_admin_company_ids). */
  companies: readonly { id: string; name: string }[];
  isSuperAdmin: boolean;
  currentUserId: string | null;
}

/** Configurações → Acessos: quem administra ou gere as empresas, numa tabela só. */
export const AdminsManager: React.FC<AdminsManagerProps> = ({
  companies,
  isSuperAdmin,
  currentUserId,
}) => {
  const { toast } = useToast();
  const platform = usePlatformAdmins();
  const overview = useAdminsOverview(companies, isSuperAdmin ? platform.admins : NONE);
  const action = useMembershipAction();
  const [filters, setFilters] = useState({ companyId: 'all', search: '' });
  const [creating, setCreating] = useState(false);
  const [companiesOfId, setCompaniesOfId] = useState<string | null>(null);
  const [password, setPassword] = useState<PlatformAdmin | null>(null);
  const [repair, setRepair] = useState<PlatformAdmin | null>(null);
  const [removing, setRemoving] = useState<AdminRow | null>(null);

  const rows = filterAdminRows(overview.rows, filters);
  const companiesOf = overview.rows.find(r => r.userId === companiesOfId) ?? null;

  const addAdmin = async (companyId: string, userId: string, role: 'admin' | 'gestor') =>
    (await action.run(
      () => companyMembershipService.addAdmin(companyId, userId, role),
      role === 'admin' ? 'Administrador adicionado' : 'Gestor adicionado'
    )) !== undefined;

  const failed = (error: unknown) =>
    toast({
      title: 'Erro',
      description: error instanceof Error ? error.message : 'Erro desconhecido',
      variant: 'destructive',
    });

  return (
    <div className="space-y-4">
      <ReauthDialog open={action.reauthOpen} onDone={action.finishReauth} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rz-muted" />
          <Input
            type="search"
            placeholder="Pesquisar pessoa ou empresa…"
            aria-label="Pesquisar pessoa ou empresa"
            value={filters.search}
            onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
            className="h-9 rounded-full border-rz-line pl-9 text-[13px]"
          />
        </div>
        {companies.length > 1 && (
          <CompanySelect
            companies={companies}
            value={filters.companyId}
            onChange={companyId => setFilters(f => ({ ...f, companyId }))}
            allLabel="Todas as empresas"
            aria-label="Empresa"
            className="h-9 rounded-full border-rz-line text-[13px] sm:w-[220px]"
          />
        )}
        <Button
          variant="gold"
          className="rounded-full sm:ml-auto"
          onClick={() => setCreating(true)}
        >
          <Plus className="h-4 w-4" /> Novo administrador
        </Button>
      </div>

      <section className="overflow-hidden rounded-[28px] bg-white shadow-rz-soft ring-1 ring-rz-line">
        <QueryState
          isLoading={overview.isLoading || platform.isLoading}
          error={overview.error}
          isEmpty={rows.length === 0}
          emptyTitle="Ninguém com estes filtros"
          onRetry={() => void overview.refetch()}
        >
          <div
            className={`${ADMIN_GRID} hidden border-b border-rz-line px-4 py-2 text-[11.5px] font-semibold uppercase tracking-wide text-rz-muted md:grid`}
            aria-hidden
          >
            <span>Pessoa ({rows.length})</span>
            <span>Empresas</span>
            <span>Tipo</span>
            <span />
          </div>
          <ul className="divide-y divide-rz-line">
            {rows.map(row => (
              <AdminRowItem
                key={row.userId}
                row={row}
                isMe={row.userId === currentUserId}
                canManagePlatform={isSuperAdmin}
                onCompanies={() => setCompaniesOfId(row.userId)}
                onPassword={() => setPassword(row.platform ?? null)}
                onRepair={() => setRepair(row.platform ?? null)}
                onRemoveSuper={() => setRemoving(row)}
              />
            ))}
          </ul>
        </QueryState>
      </section>

      <NewAdminDialog
        open={creating}
        companies={companies}
        viewersOf={overview.viewersOf}
        pending={action.pending}
        onClose={() => setCreating(false)}
        onAdd={addAdmin}
        onInvite={async input => {
          try {
            await platform.invite(input);
            await overview.refetch();
            toast({
              title: 'Conta de administrador criada',
              description: 'Recebe os dados por email.',
            });
            return true;
          } catch (error: unknown) {
            failed(error);
            return false;
          }
        }}
      />
      <AdminCompaniesDialog
        key={companiesOfId ?? 'none'}
        row={companiesOf}
        companies={companies}
        pending={action.pending}
        onClose={() => setCompaniesOfId(null)}
        onAdd={async (companyId, role) => {
          if (companiesOf) await addAdmin(companyId, companiesOf.userId, role);
        }}
        onRemove={async companyId => {
          if (!companiesOf) return;
          await action.run(
            () => companyMembershipService.removeAdmin(companyId, companiesOf.userId),
            'Acesso retirado'
          );
        }}
      />
      <ChangeAdminPasswordDialog
        admin={password}
        open={!!password}
        onOpenChange={open => !open && setPassword(null)}
      />
      <RepairMixedAccountDialog
        admin={repair}
        open={!!repair}
        onOpenChange={open => !open && setRepair(null)}
        onSuccess={platform.refetch}
      />
      <DeleteConfirmDialog
        open={!!removing}
        onOpenChange={open => !open && setRemoving(null)}
        title="Deixar de ser super admin"
        description="Deixa de ver todas as empresas. Continua administrador das empresas da lista dele, se tiver."
        itemName={removing?.name}
        onConfirm={async () => {
          if (!removing) return;
          try {
            await platform.remove(removing.userId);
            await overview.refetch();
            toast({ title: 'Super admin retirado' });
          } catch (error: unknown) {
            failed(error);
          }
          setRemoving(null);
        }}
      />
    </div>
  );
};

const NONE: PlatformAdmin[] = [];
