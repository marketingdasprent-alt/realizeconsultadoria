import React from 'react';
import {
  ArrowRightLeft,
  ClipboardPaste,
  Copy,
  MoreHorizontal,
  Pencil,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { IconButton } from '../controls';

interface FunctionMenuProps {
  /** Nome da função de onde se copiou; null se não há nada para colar aqui. */
  pasteFrom: string | null;
  canCopy: boolean;
  onRename: () => void;
  onMove: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDelete: () => void;
}

const Item: React.FC<{
  icon: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ icon: Icon, onSelect, disabled, children }) => (
  <DropdownMenuItem onSelect={onSelect} disabled={disabled} className="min-h-9 gap-3 text-[15px]">
    <Icon className="h-4 w-4 text-rz-muted" strokeWidth={1.75} aria-hidden />
    {children}
  </DropdownMenuItem>
);

export const FunctionMenu: React.FC<FunctionMenuProps> = ({
  pasteFrom,
  canCopy,
  onRename,
  onMove,
  onCopy,
  onPaste,
  onDelete,
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <IconButton icon={MoreHorizontal} label="Mais opções da função" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-60 rounded-xl">
      <Item icon={Pencil} onSelect={onRename}>
        Mudar o nome
      </Item>
      <Item icon={ArrowRightLeft} onSelect={onMove}>
        Mudar de departamento
      </Item>
      <DropdownMenuSeparator />
      <Item icon={Copy} onSelect={onCopy} disabled={!canCopy}>
        Copiar permissões
      </Item>
      {pasteFrom && (
        <Item icon={ClipboardPaste} onSelect={onPaste} disabled={!canCopy}>
          Colar permissões de {pasteFrom}
        </Item>
      )}
      <DropdownMenuSeparator />
      <Item icon={Trash2} onSelect={onDelete}>
        Apagar função
      </Item>
    </DropdownMenuContent>
  </DropdownMenu>
);
