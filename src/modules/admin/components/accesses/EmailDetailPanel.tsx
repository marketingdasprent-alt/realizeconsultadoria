import React from 'react';
import { Loader2, Pencil, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { mailboxActionLabel } from '../../lib/credentials';
import type { EmailRowData } from '../../lib/emailRows';
import { credentialService } from '../../services/credentialService';
import { MailboxBadge } from './MailboxBadge';
import { CopyButton, SecretText } from './SecretText';

interface EmailDetailPanelProps {
  row: EmailRowData | null;
  linking: boolean;
  canManage: boolean;
  onClose: () => void;
  onLink: () => void;
  onPeople: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const LABEL = 'text-[11.5px] font-semibold uppercase tracking-wide text-rz-muted';

/** Painel à direita com tudo de uma caixa: palavra-passe, pessoas, Webmail e ações. */
export const EmailDetailPanel: React.FC<EmailDetailPanelProps> = ({
  row,
  linking,
  canManage,
  onClose,
  onLink,
  onPeople,
  onEdit,
  onDelete,
}) => (
  <Sheet open={!!row} onOpenChange={open => !open && onClose()}>
    <SheetContent className="w-full overflow-y-auto sm:max-w-md">
      {row && (
        <div className="space-y-6">
          <div className="pr-8">
            <div className="flex min-w-0 items-center gap-1">
              <SheetTitle className="truncate text-[17px] font-extrabold">
                {row.credential.username}
              </SheetTitle>
              <CopyButton value={row.credential.username} label="Copiar endereço" />
            </div>
            <SheetDescription className="text-[13px]">
              {row.department ? 'Email departamental' : 'Email pessoal'} ·{' '}
              {row.credential.companies?.name ?? 'Outro (sem empresa)'}
            </SheetDescription>
          </div>

          <section className="space-y-1.5">
            <h5 className={LABEL}>Palavra-passe</h5>
            <SecretText load={() => credentialService.revealPassword(row.credential.id)} />
          </section>

          <section className="space-y-1.5">
            <h5 className={LABEL}>Webmail</h5>
            <div className="flex flex-wrap items-center gap-2">
              <MailboxBadge state={row.state} />
              {row.state === 'linked' && row.mailbox && (
                <span className="text-[12.5px] text-rz-muted">
                  no Webmail de {row.mailbox.members.length}{' '}
                  {row.mailbox.members.length === 1 ? 'pessoa' : 'pessoas'}
                </span>
              )}
              {canManage && row.state !== 'nobody' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="ml-auto rounded-full"
                  onClick={onLink}
                  disabled={linking}
                >
                  {linking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {mailboxActionLabel(row.state)}
                </Button>
              )}
            </div>
            {row.state === 'error' && row.mailbox?.last_error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
                {row.mailbox.last_error}
              </p>
            )}
            {row.state === 'nobody' && (
              <p className="text-[12.5px] text-rz-muted">
                Ninguém com conta na app tem esta caixa. Escolha as pessoas para a ligar.
              </p>
            )}
          </section>

          <section className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h5 className={LABEL}>Pessoas ({row.people.length})</h5>
              {canManage && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto rounded-full"
                  onClick={onPeople}
                >
                  <Users className="h-4 w-4" /> Mudar
                </Button>
              )}
            </div>
            {row.people.length === 0 ? (
              <p className="text-[13px] text-rz-muted">Ninguém.</p>
            ) : (
              <ul className="divide-y divide-rz-line rounded-xl ring-1 ring-rz-line">
                {row.people.map(name => (
                  <li key={name} className="px-3 py-2 text-[13px]">
                    {name}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {canManage && (
            <div className="flex gap-2 border-t border-rz-line pt-4">
              <Button variant="outline" className="rounded-full" onClick={onEdit}>
                <Pencil className="h-4 w-4" /> Editar
              </Button>
              <Button
                variant="ghost"
                className="ml-auto rounded-full text-red-600 hover:bg-red-50 hover:text-red-600"
                onClick={onDelete}
              >
                <Trash2 className="h-4 w-4" /> Eliminar
              </Button>
            </div>
          )}
        </div>
      )}
    </SheetContent>
  </Sheet>
);
