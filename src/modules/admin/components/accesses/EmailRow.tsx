import React from 'react';
import { Link2, MoreHorizontal, Pencil, Trash2, Users } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { mailboxActionLabel } from '../../lib/credentials';
import { peopleSummary, type EmailRowData } from '../../lib/emailRows';
import { credentialService } from '../../services/credentialService';
import { MailboxBadge } from './MailboxBadge';
import { SecretText } from './SecretText';

/** Colunas da tabela de emails (cabeçalho e linhas). */
export const EMAIL_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_150px_120px_36px]';

interface EmailRowProps extends EmailRowData {
  /** Mostra a empresa por baixo do endereço (quando se vêem todas). */
  showCompany: boolean;
  selected: boolean;
  canManage: boolean;
  onOpen: () => void;
  onLink: () => void;
  onPeople: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** Uma caixa de email numa linha: endereço, pessoas, estado e o menu «⋯». */
export const EmailRow: React.FC<EmailRowProps> = ({
  credential,
  department,
  people,
  mailbox,
  state,
  showCompany,
  selected,
  canManage,
  onOpen,
  onLink,
  onPeople,
  onEdit,
  onDelete,
}) => {
  const kind = department ? 'Departamental' : 'Pessoal';
  return (
    <li
      onClick={onOpen}
      className={`${EMAIL_GRID} cursor-pointer px-4 py-2.5 hover:bg-rz-canvas/60 ${selected ? 'bg-rz-primary-soft/50' : ''}`}
    >
      <button
        type="button"
        onClick={event => {
          event.stopPropagation();
          onOpen();
        }}
        className="min-w-0 text-left"
        aria-label={`Ver detalhes de ${credential.username}`}
      >
        <span className="block truncate text-[13.5px] font-semibold text-rz-ink">
          {credential.username}
        </span>
        <span className="block truncate text-[12px] text-rz-muted">
          {showCompany ? `${kind} · ${credential.companies?.name ?? 'Outro'}` : kind}
          <span className="md:hidden"> · {peopleSummary(people)}</span>
        </span>
      </button>

      <span
        className={`hidden truncate text-[13px] md:block ${people.length ? '' : 'text-rz-muted'}`}
        title={people.join(', ')}
      >
        {peopleSummary(people)}
      </span>

      {/* Como na aba Acessos: escondida, com mostrar e copiar (no telemóvel fica no painel). */}
      <span className="hidden min-w-0 md:block" onClick={event => event.stopPropagation()}>
        <SecretText load={() => credentialService.revealPassword(credential.id)} />
      </span>

      <MailboxBadge state={state} title={mailbox?.last_error ?? undefined} />

      <span onClick={event => event.stopPropagation()}>
        {canManage ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="rounded-full p-2 text-rz-muted hover:bg-rz-canvas hover:text-rz-ink"
                aria-label={`Mais ações de ${credential.username}`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {state !== 'nobody' && (
                <DropdownMenuItem onSelect={onLink}>
                  <Link2 className="mr-2 h-4 w-4" aria-hidden />
                  {mailboxActionLabel(state)} no Webmail
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={onPeople}>
                <Users className="mr-2 h-4 w-4" aria-hidden />
                Pessoas
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil className="mr-2 h-4 w-4" aria-hidden />
                Editar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onDelete} className="text-red-600 focus:text-red-600">
                <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="block w-8" />
        )}
      </span>
    </li>
  );
};
