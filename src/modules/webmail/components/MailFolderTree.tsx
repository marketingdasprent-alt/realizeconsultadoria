import React, { useMemo, useState } from 'react';
import { ChevronRight, Folder, FolderOpen, FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { cn } from '@/lib/utils';
import { useMailDrop } from '../hooks/useMailDrop';
import { SIDEBAR_TREE_ROW, TREE_INDENT, TREE_STEP } from '../lib/mailFormat';
import type { CustomFolderRef, MailCustomFolder, MailSummary } from '../types';
import { UnreadCount } from './UnreadCount';

interface MailFolderTreeProps {
  accountId: string;
  folders: MailCustomFolder[];
  selected: CustomFolderRef | null;
  onPick: (folder: CustomFolderRef) => void;
  /** Nova subpasta de parentId. */
  onNew?: (accountId: string, parentId: string) => void;
  /** Emails largados em cima de uma pasta (arrastar da lista). */
  onDropMails?: (mails: MailSummary[], folder: CustomFolderRef) => void;
  /** Mudar o nome / apagar (menu do botão direito). */
  onRename?: (folder: CustomFolderRef) => void;
  onDelete?: (folder: CustomFolderRef) => void;
}

const childrenOf = (folders: MailCustomFolder[]) => {
  const map = new Map<string | null, MailCustomFolder[]>();
  for (const folder of folders) {
    const key = folder.parentId;
    map.set(key, [...(map.get(key) ?? []), folder]);
  }
  map.forEach(list => list.sort((a, b) => a.name.localeCompare(b.name, 'pt')));
  return map;
};

/** Pastas criadas pela pessoa numa caixa, em árvore; as subpastas abrem com a seta. */
export const MailFolderTree: React.FC<MailFolderTreeProps> = ({
  accountId,
  folders,
  selected,
  onPick,
  onNew,
  onDropMails,
  onRename,
  onDelete,
}) => {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const drop = useMailDrop();
  const tree = useMemo(() => childrenOf(folders), [folders]);

  const toggle = (id: string) =>
    setOpen(current => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const renderLevel = (parentId: string | null, depth: number): React.ReactNode =>
    (tree.get(parentId) ?? []).map(folder => {
      const key = `${accountId}|${folder.id}`;
      const kids = tree.get(folder.id) ?? [];
      const isOpen = open.has(folder.id);
      const isActive = selected?.accountId === accountId && selected.id === folder.id;
      const ref: CustomFolderRef = { accountId, id: folder.id, name: folder.name };
      const indent = TREE_INDENT + depth * TREE_STEP;
      const row = (
        <div
          className={cn(
            'group relative rounded-2xl',
            drop.overKey === key && 'bg-rz-primary-soft ring-2 ring-rz-primary'
          )}
          {...(onDropMails ? drop.bind(key, accountId, mails => onDropMails(mails, ref)) : {})}
        >
          {kids.length > 0 && (
            <button
              type="button"
              onClick={() => toggle(folder.id)}
              className="absolute top-1/2 z-10 flex h-6 w-5 -translate-y-1/2 items-center justify-center text-rz-muted hover:text-rz-ink"
              style={{ left: indent - 20 }}
              aria-label={isOpen ? `Fechar ${folder.name}` : `Abrir ${folder.name}`}
              aria-expanded={isOpen}
            >
              <ChevronRight
                className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-90')}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => onPick(ref)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              SIDEBAR_TREE_ROW,
              isActive ? 'bg-rz-primary-soft text-rz-primary' : 'hover:bg-white/70'
            )}
            style={{ paddingLeft: indent }}
            title={folder.name}
          >
            <Folder className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-left">{folder.name}</span>
            <UnreadCount value={folder.unread} />
          </button>
          {onNew && (
            <button
              type="button"
              onClick={() => onNew(accountId, folder.id)}
              aria-label={`Nova subpasta em ${folder.name}`}
              title="Nova subpasta"
              className="absolute right-1.5 top-1/2 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-white text-rz-muted shadow-sm hover:text-rz-primary [@media(hover:hover)]:group-hover:flex"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      );
      return (
        <li key={key}>
          <ContextMenu>
            <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
            <ContextMenuContent className="w-52">
              <ContextMenuItem onSelect={() => onPick(ref)}>
                <FolderOpen className="mr-2 h-4 w-4" /> Abrir
              </ContextMenuItem>
              {onNew && (
                <ContextMenuItem onSelect={() => onNew(accountId, folder.id)}>
                  <FolderPlus className="mr-2 h-4 w-4" /> Nova subpasta…
                </ContextMenuItem>
              )}
              {(onRename || onDelete) && <ContextMenuSeparator />}
              {onRename && (
                <ContextMenuItem onSelect={() => onRename(ref)}>
                  <Pencil className="mr-2 h-4 w-4" /> Mudar o nome…
                </ContextMenuItem>
              )}
              {onDelete && (
                <ContextMenuItem
                  onSelect={() => onDelete(ref)}
                  className="text-rose-600 focus:text-rose-600"
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Apagar pasta…
                </ContextMenuItem>
              )}
            </ContextMenuContent>
          </ContextMenu>
          {isOpen && kids.length > 0 && <ul>{renderLevel(folder.id, depth + 1)}</ul>}
        </li>
      );
    });

  if (!folders.length) return null;
  return <ul>{renderLevel(null, 0)}</ul>;
};
