import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEmailOptions } from '@/modules/support/hooks/useMemberEmails';

interface EmailPickerProps {
  person: { userId: string; name: string };
  current?: string;
  isSaving: boolean;
  onPick: (email: string) => void;
  onCancel: () => void;
}

/** Escolher, entre os emails que o sistema já tem, aquele que recebe os avisos de tickets. */
export const EmailPicker: React.FC<EmailPickerProps> = ({
  person,
  current,
  isSaving,
  onPick,
  onCancel,
}) => {
  const [search, setSearch] = useState('');
  const { options, isLoading, isError } = useEmailOptions(person.userId, search);
  const emptyText = search.trim()
    ? 'Nenhum email do sistema com isso.'
    : `${person.name} não tem emails ligados. Escreva para procurar nos emails do sistema.`;

  return (
    <div className="space-y-2 rounded-md border bg-background p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Email de notificação de {person.name}</p>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Escolha um dos emails ligados a esta pessoa, ou procure outro.
      </p>
      <Input
        autoFocus
        value={search}
        onChange={event => setSearch(event.target.value)}
        placeholder="Procurar outro email"
        aria-label={`Procurar email de notificação de ${person.name}`}
      />
      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os emails. Tente de novo.
        </p>
      ) : options.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {isLoading ? 'A carregar emails…' : emptyText}
        </p>
      ) : (
        <ul className="max-h-64 divide-y overflow-y-auto rounded-md border" aria-label="Emails">
          {options.map(({ email, owner }) => (
            <li key={email}>
              <button
                type="button"
                disabled={isSaving}
                aria-current={email === current ? 'true' : undefined}
                onClick={() => onPick(email)}
                className="w-full px-3 py-2 text-left hover:bg-muted focus-visible:bg-muted disabled:opacity-50"
              >
                <span className="block truncate text-sm">{email}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {owner ?? 'Caixa partilhada'}
                  {email === current && ' · escolhido agora'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
