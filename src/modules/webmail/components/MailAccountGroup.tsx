import React from 'react';
import {
  AlertTriangle,
  Archive,
  BellOff,
  ChevronRight,
  File,
  FolderPlus,
  GripVertical,
  Inbox,
  Mail,
  MoreHorizontal,
  OctagonAlert,
  Send,
  Settings2,
  Star,
  Tag,
  Trash2,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import {
  ACCOUNT_DOTS,
  FOLDERS,
  SIDEBAR_ROW,
  SIDEBAR_TREE_ROW,
  TREE_INDENT,
  accountName,
} from '../lib/mailFormat';
import type {
  CustomFolderRef,
  MailAccount,
  MailCustomFolder,
  MailFolder,
  MailSummary,
} from '../types';
import { MailFolderTree } from './MailFolderTree';
import { UnreadCount } from './UnreadCount';

const FOLDER_ICONS: Record<MailFolder, LucideIcon> = {
  inbox: Inbox,
  unread: Mail,
  starred: Star,
  sent: Send,
  drafts: File,
  archive: Archive,
  spam: OctagonAlert,
  trash: Trash2,
};

const FOLDER_LABEL = new Map(FOLDERS.map(item => [item.key, item.label]));

/** Uma pasta fixa (Entrada, Enviados…) dentro de um grupo. */
export const FolderRow: React.FC<{
  folder: MailFolder;
  active: boolean;
  unread?: number;
  onPick: () => void;
}> = ({ folder, active, unread, onPick }) => {
  const Icon = FOLDER_ICONS[folder];
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        aria-current={active ? 'page' : undefined}
        className={cn(
          SIDEBAR_TREE_ROW,
          active ? 'bg-rz-primary-soft text-rz-primary' : 'hover:bg-white/70'
        )}
        style={{ paddingLeft: TREE_INDENT }}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{FOLDER_LABEL.get(folder)}</span>
        {(folder === 'inbox' || folder === 'unread') && <UnreadCount value={unread} />}
      </button>
    </li>
  );
};

/** Seta de abrir e fechar um grupo (roda quando está aberto). */
export const GroupChevron: React.FC<{ open: boolean }> = ({ open }) => (
  <ChevronRight
    className={cn('h-3.5 w-3.5 shrink-0 text-rz-muted transition-transform', open && 'rotate-90')}
  />
);

// Pega na margem esquerda do nome da caixa (com área de toque maior); no rato só aparece ao passar.
const HANDLE =
  "absolute inset-y-0 -left-3 flex w-3 cursor-grab touch-none items-center justify-center text-rz-muted opacity-40 outline-none before:absolute before:inset-y-0 before:left-0 before:-right-3 before:touch-none before:content-[''] focus-visible:opacity-100 active:cursor-grabbing [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/account:opacity-70";

interface MailAccountGroupProps {
  account: MailAccount;
  /** Pastas fixas desta caixa, pela ordem da barra. */
  folders: readonly MailFolder[];
  open: boolean;
  onToggle: () => void;
  /** Pasta fixa aberta nesta caixa (null = outra caixa ou uma pasta da pessoa). */
  activeFolder: MailFolder | null;
  customFolder: CustomFolderRef | null;
  /** Por ler na Entrada desta caixa. */
  unread?: number;
  customFolders: MailCustomFolder[];
  isDragging: boolean;
  /** Eventos da pega de arrastar (sem pega quando só há uma caixa). */
  handleProps?: React.HTMLAttributes<HTMLSpanElement>;
  rowRef: (element: HTMLElement | null) => void;
  onFolder: (accountId: string, folder: MailFolder) => void;
  onCustomFolder: (folder: CustomFolderRef) => void;
  onSettings: (account: MailAccount) => void;
  /** Ações que só existem fora da pré-visualização. */
  onNewFolder?: (accountId: string, parentId: string | null) => void;
  onDropToFolder?: (mails: MailSummary[], folder: CustomFolderRef) => void;
  onRenameFolder?: (folder: CustomFolderRef) => void;
  onDeleteFolder?: (folder: CustomFolderRef) => void;
  onLabels?: (accountId: string) => void;
  onRules?: (accountId: string) => void;
}

interface MenuEntry {
  key: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  separatorBefore?: boolean;
}

/**
 * Uma caixa na barra lateral, como no Outlook: o nome abre e fecha o grupo; por baixo ficam as
 * pastas dela (Entrada, Rascunhos…) e as pastas criadas pela pessoa. Carregar numa pasta escolhe
 * a caixa e a pasta ao mesmo tempo.
 */
export const MailAccountGroup: React.FC<MailAccountGroupProps> = props => {
  const { account, open } = props;
  const name = accountName(account);
  const holdsView = props.activeFolder !== null || props.customFolder?.accountId === account.id;

  const entries: MenuEntry[] = [
    {
      key: 'inbox',
      label: 'Abrir a Entrada',
      icon: Inbox,
      onSelect: () => props.onFolder(account.id, 'inbox'),
    },
    ...(props.onNewFolder
      ? [
          {
            key: 'folder',
            label: 'Nova pasta…',
            icon: FolderPlus,
            onSelect: () => props.onNewFolder?.(account.id, null),
          },
        ]
      : []),
    ...(props.onLabels
      ? [
          {
            key: 'labels',
            label: 'Marcadores…',
            icon: Tag,
            onSelect: () => props.onLabels?.(account.id),
          },
        ]
      : []),
    ...(props.onRules
      ? [
          {
            key: 'rules',
            label: 'Regras automáticas…',
            icon: Workflow,
            onSelect: () => props.onRules?.(account.id),
          },
        ]
      : []),
    {
      key: 'settings',
      label: 'Definições da caixa…',
      icon: Settings2,
      onSelect: () => props.onSettings(account),
      separatorBefore: true,
    },
  ];

  return (
    <li
      ref={props.rowRef}
      className={cn('rounded-2xl', props.isDragging && 'relative z-10 bg-white shadow-rz-soft')}
    >
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className="group/account relative">
            {props.handleProps && (
              <span
                role="button"
                tabIndex={0}
                title="Arrastar para mudar a ordem"
                aria-label={`Mudar a ordem de ${account.email} (arrastar ou setas)`}
                className={HANDLE}
                {...props.handleProps}
              >
                <GripVertical className="h-3.5 w-3" />
              </span>
            )}
            <button
              type="button"
              onClick={props.onToggle}
              aria-expanded={open}
              title={account.email}
              className={cn(
                SIDEBAR_ROW,
                'gap-2 pl-2 pr-9',
                !open && holdsView ? 'bg-white shadow-rz-soft' : 'hover:bg-white/70'
              )}
            >
              <GroupChevron open={open} />
              <span
                className={cn('h-2.5 w-2.5 shrink-0 rounded-full', ACCOUNT_DOTS[account.color])}
              />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              {!account.notify && (
                <BellOff className="h-3.5 w-3.5 shrink-0 text-rz-muted" aria-label="Sem avisos" />
              )}
              {account.shared && (
                <Users
                  className="h-3.5 w-3.5 shrink-0 text-rz-muted"
                  aria-label="Partilhada pela empresa"
                />
              )}
              {account.status !== 'active' && (
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-amber-500"
                  aria-label="Requer atenção"
                />
              )}
              {!open && <UnreadCount value={props.unread} />}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-rz-muted opacity-60 hover:bg-rz-canvas hover:opacity-100 data-[state=open]:opacity-100"
                aria-label={`Opções de ${account.email}`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {entries.map(({ key, label, icon: Icon, onSelect, separatorBefore }) => (
                  <React.Fragment key={key}>
                    {separatorBefore && <DropdownMenuSeparator />}
                    <DropdownMenuItem onSelect={onSelect}>
                      <Icon className="mr-2 h-4 w-4" /> {label}
                    </DropdownMenuItem>
                  </React.Fragment>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-56">
          {entries.map(({ key, label, icon: Icon, onSelect, separatorBefore }) => (
            <React.Fragment key={key}>
              {separatorBefore && <ContextMenuSeparator />}
              <ContextMenuItem onSelect={onSelect}>
                <Icon className="mr-2 h-4 w-4" /> {label}
              </ContextMenuItem>
            </React.Fragment>
          ))}
        </ContextMenuContent>
      </ContextMenu>

      {open && (
        <div role="group" aria-label={`Pastas de ${name}`}>
          <ul>
            {props.folders.map(folder => (
              <FolderRow
                key={folder}
                folder={folder}
                active={props.activeFolder === folder}
                unread={props.unread}
                onPick={() => props.onFolder(account.id, folder)}
              />
            ))}
          </ul>
          <MailFolderTree
            accountId={account.id}
            folders={props.customFolders}
            selected={props.customFolder}
            onPick={props.onCustomFolder}
            onNew={props.onNewFolder}
            onDropMails={props.onDropToFolder}
            onRename={props.onRenameFolder}
            onDelete={props.onDeleteFolder}
          />
        </div>
      )}
    </li>
  );
};
