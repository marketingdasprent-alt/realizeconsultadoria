import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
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
  onAssign: (person: { id: string; name: string } | null) => void;
  busy: boolean;
  /** Ids de quem está a ver o ticket, para marcar "(eu)". */
  myIds: readonly string[];
  /** O botão que abre o menu. */
  children: React.ReactElement;
}

/** As outras pessoas que podem ficar com o ticket, com os tickets em aberto de cada uma. */
export const TicketAssigneeMenu: React.FC<TicketAssigneeMenuProps> = ({
  ticketId,
  assigneeId,
  onAssign,
  busy,
  myIds,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useTicketAssignees(ticketId, open);
  const others = (data ?? []).filter(person => person.user_id !== assigneeId);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild disabled={busy}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 rounded-2xl p-1.5 shadow-rz-pop">
        {isLoading && (
          <div role="status" aria-label="A carregar os colegas">
            <Loader2 className="mx-auto my-3 h-4 w-4 animate-spin text-rz-primary" aria-hidden />
          </div>
        )}
        {isError && (
          <p className="px-2.5 py-2 text-[12.5px] text-rz-muted">Não foi possível carregar.</p>
        )}
        {data && others.length === 0 && (
          <p className="px-2.5 py-2 text-[12.5px] text-rz-muted">
            Não há mais ninguém neste departamento.
          </p>
        )}
        {others.map(person => (
          <DropdownMenuItem
            key={person.user_id}
            onSelect={() => onAssign({ id: person.user_id, name: person.name })}
            className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13.5px] font-semibold"
          >
            <AssigneeAvatar name={person.name} photo={avatarUrl(person.avatar_path)} size="xs" />
            <span className="min-w-0 flex-1 truncate">
              {person.name}
              {myIds.includes(person.user_id) && (
                <span className="font-medium text-rz-muted"> (eu)</span>
              )}
            </span>
            <span className="text-[11.5px] font-medium text-rz-muted">
              {person.open_count} em aberto
            </span>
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
