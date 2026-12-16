import React, { useState } from 'react';
import { UserMinus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/modules/workspace/components/UserAvatar';
import { EmailPicker } from './EmailPicker';

interface MemberRowProps {
  userId: string;
  name: string;
  photo: string | null;
  details: string[];
  /** undefined = ainda não se sabe (a carregar ou falhou); null = por escolher. */
  email: string | null | undefined;
  canRemove: boolean;
  isRemoving: boolean;
  isSavingEmail: boolean;
  onRemove: () => void;
  onPickEmail: (email: string) => void;
}

/** Uma pessoa do departamento: quem é, para onde vão os avisos e «Remover». */
export const MemberRow: React.FC<MemberRowProps> = ({
  userId,
  name,
  photo,
  details,
  email,
  canRemove,
  isRemoving,
  isSavingEmail,
  onRemove,
  onPickEmail,
}) => {
  const [isPicking, setIsPicking] = useState(false);

  return (
    <li className="space-y-2 px-3 py-2">
      <div className="flex items-center gap-3">
        <UserAvatar name={name} src={photo} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{name}</p>
          {details.length > 0 && (
            <p className="text-xs text-muted-foreground">{details.join(' · ')}</p>
          )}
          {email !== undefined && (
            <p className="flex flex-wrap items-center gap-x-2 text-xs">
              {email ? (
                <span className="break-all text-muted-foreground">Avisos para {email}</span>
              ) : (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  Sem email de notificação
                </span>
              )}
              <button
                type="button"
                className="font-medium text-primary underline-offset-2 hover:underline"
                aria-label={`${email ? 'Mudar' : 'Escolher'} email de ${name}`}
                aria-expanded={isPicking}
                onClick={() => setIsPicking(open => !open)}
              >
                {email ? 'Mudar' : 'Escolher email'}
              </button>
            </p>
          )}
        </div>
        {canRemove && (
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 text-destructive hover:text-destructive"
            aria-label={`Remover ${name}`}
            disabled={isRemoving}
            onClick={onRemove}
          >
            <UserMinus className="mr-1 h-4 w-4" aria-hidden="true" />
            Remover
          </Button>
        )}
      </div>
      {isPicking && (
        <EmailPicker
          person={{ userId, name }}
          current={email ?? undefined}
          isSaving={isSavingEmail}
          onCancel={() => setIsPicking(false)}
          onPick={picked => {
            onPickEmail(picked);
            setIsPicking(false);
          }}
        />
      )}
    </li>
  );
};
