import React, { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { avatarUrl } from '@/modules/workspace/lib/avatars';
import { useTicketAssignees } from '../../hooks/useSupportConversation';
import { AssigneeAvatar } from './AssigneeAvatar';

interface TicketAssigneeMenuProps {
  ticketId: string;
  /** Responsável atual (null = ninguém). */
  assigneeId: string | null;
  onAssign: (userId: string | null) => void;
  busy: boolean;
  /** O botão que abre o menu (a pílula "Responsável" ou "Passar a…"). */
  children: React.ReactElement;
}

/** Quem pode ficar com o ticket (administradores e equipa do departamento), com a carga de cada um. */
export const TicketAssigneeMenu: React.FC<TicketAssigneeMenuProps> = ({
  ticketId,
  assigneeId,
  onAssign,
  busy,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useTicketAssignees(ticketId, open);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild disabled={busy}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 rounded-2xl p-1.5 shadow-rz-pop">
        {isLoading && <Loader2 className="mx-auto my-3 h-4 w-4 animate-spin text-rz-primary" />}
        {isError && (
          <p className="px-2.5 py-2 text-[12.5px] text-rz-muted">Não foi possível carregar.</p>
        )}
        {(data ?? []).map(person => (
          <DropdownMenuItem
            key={person.user_id}
            onSelect={() => person.user_id !== assigneeId && onAssign(person.user_id)}
            className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13.5px] font-semibold"
          >
            <AssigneeAvatar name={person.name} photo={avatarUrl(person.avatar_path)} size="xs" />
            <span className="min-w-0 flex-1 truncate">{person.name}</span>
            <span className="text-[11.5px] font-medium text-rz-muted">{person.open_count}</span>
            {person.user_id === assigneeId && <Check className="h-4 w-4 text-rz-primary" />}
          </DropdownMenuItem>
        ))}
        {assigneeId && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => onAssign(null)}
              className="cursor-pointer rounded-xl px-2.5 py-2 text-[13.5px] font-semibold text-rz-muted"
            >
              Tirar o responsável
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
