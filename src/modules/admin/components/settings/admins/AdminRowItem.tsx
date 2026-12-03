import React from 'react';
import { AlertTriangle, Building2, Key, MoreHorizontal, ShieldOff, Wrench } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { adminKindLabel, companiesSummary, type AdminRow } from '../../../lib/adminsTable';

/** Colunas da tabela (cabeçalho e linhas). */
export const ADMIN_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_130px_36px]';

const KIND_CLASS: Record<string, string> = {
  'Super admin': 'bg-rz-primary-soft text-rz-primary',
  Administrador: 'bg-emerald-50 text-emerald-700',
  Gestor: 'bg-rz-canvas text-rz-muted',
};

interface AdminRowItemProps {
  row: AdminRow;
  isMe: boolean;
  /** O super admin pode mudar a palavra-passe, reparar e retirar outros super admins. */
  canManagePlatform: boolean;
  onCompanies: () => void;
  onPassword: () => void;
  onRepair: () => void;
  onRemoveSuper: () => void;
}

/** Uma pessoa: nome e email, as empresas que gere, o tipo e o menu «⋯». */
export const AdminRowItem: React.FC<AdminRowItemProps> = ({
  row,
  isMe,
  canManagePlatform,
  onCompanies,
  onPassword,
  onRepair,
  onRemoveSuper,
}) => {
  const kind = adminKindLabel(row);
  const platform = canManagePlatform && row.platform && !isMe;
  const conflict = !!row.platform?.has_email_conflict;
  return (
    <li className={`${ADMIN_GRID} px-4 py-2.5`}>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[13.5px] font-semibold text-rz-ink">{row.name}</span>
          {isMe && (
            <span className="rounded-full bg-rz-canvas px-1.5 text-[11px] text-rz-muted">Você</span>
          )}
          {conflict && (
            <AlertTriangle
              className="h-3.5 w-3.5 shrink-0 text-amber-600"
              aria-label="Conflito de email"
            />
          )}
        </span>
        <span className="block truncate text-[12px] text-rz-muted">{row.email}</span>
        <span className="block truncate text-[12px] text-rz-muted md:hidden">
          {companiesSummary(row)}
        </span>
      </span>

      <span
        className="hidden truncate text-[13px] md:block"
        title={row.memberships.map(m => m.companyName).join(', ')}
      >
        {companiesSummary(row)}
      </span>

      <span className="hidden md:block">
        <span
          className={cn(
            'inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
            KIND_CLASS[kind]
          )}
        >
          {kind}
        </span>
      </span>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="justify-self-end rounded-full p-2 text-rz-muted hover:bg-rz-canvas hover:text-rz-ink"
            aria-label={`Mais ações de ${row.name}`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onCompanies}>
            <Building2 className="mr-2 h-4 w-4" aria-hidden />
            Empresas
          </DropdownMenuItem>
          {platform && (
            <DropdownMenuItem onSelect={onPassword}>
              <Key className="mr-2 h-4 w-4" aria-hidden />
              Alterar palavra-passe
            </DropdownMenuItem>
          )}
          {platform && conflict && (
            <DropdownMenuItem onSelect={onRepair}>
              <Wrench className="mr-2 h-4 w-4" aria-hidden />
              Reparar conta misturada
            </DropdownMenuItem>
          )}
          {platform && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={onRemoveSuper}
                className="text-red-600 focus:text-red-600"
              >
                <ShieldOff className="mr-2 h-4 w-4" aria-hidden />
                Deixar de ser super admin
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};
