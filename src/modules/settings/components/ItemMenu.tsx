import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  MoreHorizontal,
  Pencil,
  Trash2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { IconButton } from './controls';

interface ItemMenuProps {
  /** Nome da linha, para se saber de que é o menu. */
  name: string;
  onPeople?: () => void;
  onEdit?: () => void;
  onUp?: () => void;
  onDown?: () => void;
  onDelete?: () => void;
}

/** Menu "…" de uma linha. Só aparecem as opções passadas. */
export const ItemMenu: React.FC<ItemMenuProps> = ({
  name,
  onPeople,
  onEdit,
  onUp,
  onDown,
  onDelete,
}) => {
  const options: [LucideIcon, string, (() => void) | undefined][] = [
    [Users, 'Escolher pessoas', onPeople],
    [Pencil, 'Editar', onEdit],
    [ArrowUp, 'Subir', onUp],
    [ArrowDown, 'Descer', onDown],
    [Trash2, 'Apagar', onDelete],
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton icon={MoreHorizontal} label={`Opções de ${name}`} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44 rounded-xl">
        {options.map(
          ([Icon, label, onSelect]) =>
            onSelect && (
              <DropdownMenuItem key={label} className="min-h-9 gap-3" onSelect={onSelect}>
                <Icon className="h-4 w-4 text-rz-muted" strokeWidth={1.75} aria-hidden />
                {label}
              </DropdownMenuItem>
            )
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
