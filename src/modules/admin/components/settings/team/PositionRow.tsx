import { useState } from 'react';
import {
  ArrowRightLeft,
  KeyRound,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CatalogPeoplePopover } from '../CatalogPeoplePopover';
import { RenameInput } from './teamShared';
import { people } from './teamText';
import type { PositionItem } from '../../../services/catalogService';

/** Linhas da tabela: Função · Pessoas · Admin · ações (mesmas colunas no cabeçalho). */
export const POSITION_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 md:grid-cols-[minmax(0,1fr)_110px_160px_176px]';

interface PositionRowProps {
  position: PositionItem;
  usage: number;
  admin?: { memberCount: number } | null;
  isRenaming: boolean;
  onStartRename: () => void;
  onRename: (name: string) => Promise<void>;
  onCancelRename: () => void;
  renamePending: boolean;
  onPermissions: () => void;
  onMove: () => void;
  onDelete: () => void;
  moveLabel: string;
}

/** Uma função na tabela do departamento; as ações raras ficam no menu «⋯». */
export const PositionRow: React.FC<PositionRowProps> = ({
  position,
  usage,
  admin,
  isRenaming,
  onStartRename,
  onRename,
  onCancelRename,
  renamePending,
  onPermissions,
  onMove,
  onDelete,
  moveLabel,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  if (isRenaming) {
    return (
      <li className="py-2">
        <RenameInput
          label={`Novo nome para a função ${position.name}`}
          initial={position.name}
          isPending={renamePending}
          onSave={onRename}
          onCancel={onCancelRename}
        />
      </li>
    );
  }
  return (
    <li className={`${POSITION_GRID} py-2`}>
      <span className="truncate text-[13.5px] font-medium" title={position.name}>
        {position.name}
      </span>
      {/* Telemóvel: pessoas e admin numa segunda linha; no computador, colunas da tabela */}
      <span className="order-last col-span-2 flex flex-wrap items-center gap-2 md:order-none md:contents">
        <span>
          {usage > 0 ? (
            <CatalogPeoplePopover kind="job_positions" name={position.name} count={usage} />
          ) : (
            <span className="text-[12.5px] text-rz-muted">{people(0)}</span>
          )}
        </span>
        <span>
          {admin ? (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3 w-3" aria-hidden />
              Admin · {people(admin.memberCount)}
            </span>
          ) : (
            <span
              className="hidden text-[12.5px] text-rz-muted md:inline"
              aria-label="Sem permissão de admin"
            >
              —
            </span>
          )}
        </span>
      </span>
      <span className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={onPermissions}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-rz-primary ring-1 ring-rz-line hover:bg-rz-primary-soft"
          aria-label={`Permissões de ${position.name}`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden sm:inline">Permissões</span>
        </button>
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="rounded-full p-2 text-rz-muted hover:bg-rz-canvas hover:text-rz-ink"
              aria-label={`Mais ações de ${position.name}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onStartRename}>
              <Pencil className="mr-2 h-4 w-4" aria-hidden />
              Mudar o nome
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onMove}>
              <ArrowRightLeft className="mr-2 h-4 w-4" aria-hidden />
              {moveLabel}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onDelete} className="text-red-600 focus:text-red-600">
              <Trash2 className="mr-2 h-4 w-4" aria-hidden />
              Apagar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    </li>
  );
};
