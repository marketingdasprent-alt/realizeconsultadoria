import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AppWindow, Folder, Mail, MessageCircle, PenLine, Trash2, User } from 'lucide-react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  PersonAccessDialog,
  type PersonAccessTab,
} from '@/modules/workspace/components/PersonAccessDialog';
import { prefetchPersonAccess } from '@/modules/workspace/lib/personAccessQuery';
import type { PersonEntry } from '../../lib/mergePeople';

interface AdminPersonContextMenuProps {
  person: PersonEntry;
  /** Endereço da ficha (para abrir e para abrir em nova janela). */
  recordPath: string;
  onOpenRecord: () => void;
  onMessage: () => void;
  /** Só com permissão para eliminar esta ficha (alcance incluído). */
  onDelete?: () => void;
  /** Sem ficha lida não há menu de gestão: o cartão fica igual, sem menu (e sem remontar ao chegar a ficha). */
  disabled?: boolean;
  /** O cartão da pessoa. */
  children: React.ReactElement;
}

const ICON = 'h-4 w-4';

/**
 * Clique direito (ou toque longo) numa ficha do Diretório de administração: abrir a ficha,
 * mensagem (só colegas do chat), acessos (só pessoas com conta) e eliminar.
 */
export const AdminPersonContextMenu: React.FC<AdminPersonContextMenuProps> = ({
  person,
  recordPath,
  onOpenRecord,
  onMessage,
  onDelete,
  disabled = false,
  children,
}) => {
  const [access, setAccess] = useState<PersonAccessTab | null>(null);
  const queryClient = useQueryClient();
  const canMessage = person.inChat && !person.isSelf;
  // Ao escolher uma ação que abre um diálogo, o foco vai para o diálogo e não volta ao cartão
  // (senão o cartão fica com o foco por baixo do fundo escondido do diálogo)
  const opensDialog = useRef(false);
  const withDialog = (action: () => void) => () => {
    opensDialog.current = true;
    action();
  };

  return (
    <>
      <ContextMenu
        onOpenChange={open =>
          open && person.userId && prefetchPersonAccess(queryClient, person.userId)
        }
      >
        <ContextMenuTrigger asChild disabled={disabled}>
          {children}
        </ContextMenuTrigger>
        <ContextMenuContent
          className="w-60 rounded-xl"
          onCloseAutoFocus={event => {
            if (!opensDialog.current) return;
            opensDialog.current = false;
            event.preventDefault();
          }}
        >
          <ContextMenuItem onSelect={onOpenRecord} className="gap-2">
            <User className={ICON} /> Ver ficha
          </ContextMenuItem>
          <ContextMenuItem
            onSelect={() =>
              window.open(`${window.location.origin}${recordPath}`, '_blank', 'noopener')
            }
            className="gap-2"
          >
            <AppWindow className={ICON} /> Abrir ficha em nova janela
          </ContextMenuItem>
          {canMessage && (
            <ContextMenuItem onSelect={onMessage} className="gap-2">
              <MessageCircle className={ICON} /> Enviar mensagem
            </ContextMenuItem>
          )}
          {person.userId && (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem onSelect={withDialog(() => setAccess('mail'))} className="gap-2">
                <Mail className={ICON} /> Dar acesso a caixa de email…
              </ContextMenuItem>
              <ContextMenuItem onSelect={withDialog(() => setAccess('folders'))} className="gap-2">
                <Folder className={ICON} /> Dar acesso a pasta…
              </ContextMenuItem>
              <ContextMenuItem
                onSelect={withDialog(() => setAccess('signatures'))}
                className="gap-2"
              >
                <PenLine className={ICON} /> Assinaturas de email…
              </ContextMenuItem>
            </>
          )}
          {onDelete && (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem
                onSelect={withDialog(onDelete)}
                className="gap-2 text-destructive focus:text-destructive"
              >
                <Trash2 className={ICON} /> Eliminar…
              </ContextMenuItem>
            </>
          )}
        </ContextMenuContent>
      </ContextMenu>
      {!disabled && person.userId && (
        <PersonAccessDialog
          person={access ? { userId: person.userId, name: person.name } : null}
          tab={access ?? 'folders'}
          onClose={() => setAccess(null)}
        />
      )}
    </>
  );
};
