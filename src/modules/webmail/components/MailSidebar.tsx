import React, { useEffect, useState } from 'react';
import {
  ArrowDownAZ,
  Layers,
  MoreHorizontal,
  PenSquare,
  Plus,
  Users,
  Workflow,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useSortableList } from '../hooks/useSortableList';
import { sortByEmail } from '../lib/accountOrder';
import { ACCOUNT_FOLDERS, SIDEBAR_ROW, VIEW_FOLDERS } from '../lib/mailFormat';
import { isGroupOpen, readGroups, saveGroups, type GroupState } from '../lib/sidebarGroups';
import type {
  CustomFolderRef,
  MailAccount,
  MailCustomFolder,
  MailFolder,
  MailSummary,
} from '../types';
import { FolderRow, GroupChevron, MailAccountGroup } from './MailAccountGroup';
import { UnreadCount } from './UnreadCount';

/** Pastas com as vistas "Não lidos" e "Com estrela" a seguir à Entrada. */
const WITH_VIEWS: readonly MailFolder[] = [
  ACCOUNT_FOLDERS[0],
  ...VIEW_FOLDERS,
  ...ACCOUNT_FOLDERS.slice(1),
];

interface MailSidebarProps {
  accounts: MailAccount[];
  scope: string;
  folder: MailFolder;
  /** Emails por ler na Entrada, por caixa, e o total. */
  unread: Record<string, number>;
  unreadTotal: number;
  /** Escolhe a caixa ("all" = todas) e a pasta ao mesmo tempo. */
  onFolder: (scope: string, folder: MailFolder) => void;
  /** Pastas criadas pela pessoa, por caixa, e a que está aberta (se for uma delas). */
  customFolders: Record<string, MailCustomFolder[]>;
  customFolder: CustomFolderRef | null;
  onCustomFolder: (folder: CustomFolderRef) => void;
  /** Nova pasta/subpasta (não existe na pré-visualização). */
  onNewFolder?: (accountId: string | null, parentId: string | null) => void;
  /** Arrastar emails da lista para uma pasta; mudar o nome / apagar pasta. */
  onDropToFolder?: (mails: MailSummary[], folder: CustomFolderRef) => void;
  onRenameFolder?: (folder: CustomFolderRef) => void;
  onDeleteFolder?: (folder: CustomFolderRef) => void;
  /** Marcadores da caixa, nas definições dela (não existe na pré-visualização). */
  onLabels?: (accountId: string) => void;
  onCompose: () => void;
  /** Sem ele não há "Ligar caixa" (postos de email). */
  onConnect?: () => void;
  onSettings: (account: MailAccount) => void;
  onLists: () => void;
  /** Regras automáticas (não existem na pré-visualização). */
  onRules?: (accountId?: string) => void;
  onReorder: (ids: string[]) => void;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Barra lateral como no Outlook: "Todas as caixas" e cada caixa num grupo que abre e fecha, com
 * as suas pastas por baixo (as fixas e as criadas pela pessoa), e no fim os contactos e as regras.
 */
export const MailSidebar: React.FC<MailSidebarProps> = props => {
  const { accounts, scope } = props;
  const many = accounts.length > 1;
  const [groups, setGroups] = useState<GroupState>(readGroups);
  const byId = new Map(accounts.map(account => [account.id, account]));
  const sortable = useSortableList(
    accounts.map(account => account.id),
    props.onReorder
  );

  const openOf = (id: string) => isGroupOpen(groups, id, accounts.length, scope);
  const setOpen = (id: string, open: boolean) =>
    setGroups(current => {
      const next = { ...current, [id]: open };
      saveGroups(next);
      return next;
    });

  // A caixa à vista mudou por outro caminho (ligação, aviso de email novo): o grupo dela abre.
  useEffect(() => {
    if (scope !== 'all' && byId.has(scope) && !openOf(scope)) setOpen(scope, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a caixa à vista muda
  }, [scope]);

  const allOpen = openOf('all');

  return (
    <aside
      className={cn(
        'rz-scroll flex flex-col gap-4 overflow-y-auto bg-rz-canvas/60 p-3',
        props.className
      )}
      style={props.style}
    >
      <button
        type="button"
        onClick={props.onCompose}
        className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-rz-primary text-[15px] font-bold text-white shadow-rz-soft"
      >
        <PenSquare className="h-[18px] w-[18px]" /> Escrever
      </button>

      <nav aria-label="Caixas e pastas" className="flex flex-col gap-1">
        {many && (
          <section className="mb-1">
            <button
              type="button"
              onClick={() => setOpen('all', !allOpen)}
              aria-expanded={allOpen}
              className={cn(
                SIDEBAR_ROW,
                'gap-2 pl-2',
                !allOpen && scope === 'all' ? 'bg-white shadow-rz-soft' : 'hover:bg-white/70'
              )}
            >
              <GroupChevron open={allOpen} />
              <Layers className="h-4 w-4 shrink-0 text-rz-primary" />
              <span className="min-w-0 flex-1 truncate">Todas as caixas</span>
              {!allOpen && <UnreadCount value={props.unreadTotal} />}
            </button>
            {allOpen && (
              <ul role="group" aria-label="Pastas de todas as caixas">
                {WITH_VIEWS.map(folder => (
                  <FolderRow
                    key={folder}
                    folder={folder}
                    active={scope === 'all' && !props.customFolder && props.folder === folder}
                    unread={props.unreadTotal}
                    onPick={() => props.onFolder('all', folder)}
                  />
                ))}
              </ul>
            )}
          </section>
        )}

        {many && (
          <div className="flex h-6 items-center justify-between px-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-rz-muted">
              Caixas
            </p>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="-mr-1.5 flex h-6 w-6 items-center justify-center rounded-full text-rz-muted hover:bg-white"
                aria-label="Ordem das caixas"
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => props.onReorder(sortByEmail(accounts).map(a => a.id))}
                >
                  <ArrowDownAZ className="mr-2 h-4 w-4" /> Ordenar por ordem alfabética
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        <ul className="flex flex-col gap-1">
          {sortable.order.map(id => {
            const account = byId.get(id);
            if (!account) return null;
            const here = scope === id;
            return (
              <MailAccountGroup
                key={id}
                account={account}
                folders={many ? ACCOUNT_FOLDERS : WITH_VIEWS}
                open={openOf(id)}
                onToggle={() => setOpen(id, !openOf(id))}
                activeFolder={here && !props.customFolder ? props.folder : null}
                customFolder={here ? props.customFolder : null}
                unread={props.unread[id]}
                customFolders={props.customFolders[id] ?? []}
                isDragging={sortable.dragging === id}
                handleProps={many ? sortable.handleProps(id) : undefined}
                rowRef={sortable.rowRef(id)}
                onFolder={props.onFolder}
                onCustomFolder={props.onCustomFolder}
                onSettings={props.onSettings}
                onNewFolder={props.onNewFolder}
                onDropToFolder={props.onDropToFolder}
                onRenameFolder={props.onRenameFolder}
                onDeleteFolder={props.onDeleteFolder}
                onLabels={props.onLabels}
                onRules={props.onRules}
              />
            );
          })}
        </ul>

        {props.onConnect && (
          <button
            type="button"
            onClick={props.onConnect}
            className={cn(SIDEBAR_ROW, 'text-rz-primary hover:bg-white/70')}
          >
            <Plus className="h-4 w-4" /> Ligar caixa
          </button>
        )}
      </nav>

      <section>
        <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-rz-muted">
          Contactos
        </p>
        <button
          type="button"
          onClick={props.onLists}
          className={cn(SIDEBAR_ROW, 'hover:bg-white/70')}
        >
          <Users className="h-4 w-4" />{' '}
          <span className="flex-1 text-left">Listas de contactos</span>
        </button>
        {props.onRules && (
          <button
            type="button"
            onClick={() => props.onRules?.()}
            className={cn(SIDEBAR_ROW, 'hover:bg-white/70')}
          >
            <Workflow className="h-4 w-4" />{' '}
            <span className="flex-1 text-left">Regras automáticas</span>
          </button>
        )}
      </section>
    </aside>
  );
};
