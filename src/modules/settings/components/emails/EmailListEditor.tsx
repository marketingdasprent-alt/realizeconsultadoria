import React, { useId, useState } from 'react';
import { Mail, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD } from '../../lib/styles';
import type { EmailEntry, EmailList } from '../../services/emailListService';
import { IconButton, SettingsButton, SettingsSwitch } from '../controls';
import { Row } from '../primitives';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface EmailListEditorProps {
  list: EmailList;
  isSaving: boolean;
  onAdd: (email: string) => Promise<boolean>;
  onToggle: (entry: EmailEntry) => void;
  onRemove: (entry: EmailEntry) => void;
}

/** Uma lista de e-mails: campo para juntar e, por baixo, quem já lá está. */
export const EmailListEditor: React.FC<EmailListEditorProps> = ({
  list,
  isSaving,
  onAdd,
  onToggle,
  onRemove,
}) => {
  const id = useId();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = value.trim().toLowerCase();
    if (!EMAIL.test(email)) {
      setError('Escreva um e-mail completo, por exemplo nome@empresa.pt.');
      return;
    }
    if (list.entries.some(entry => entry.email.toLowerCase() === email)) {
      setError('Este e-mail já está na lista.');
      return;
    }
    if (await onAdd(email)) setValue('');
  };

  return (
    <>
      <form onSubmit={submit} noValidate className="flex max-w-[480px] gap-2 pt-3">
        <div className="relative min-w-0 flex-1">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rz-muted"
            strokeWidth={1.75}
            aria-hidden
          />
          <input
            type="email"
            aria-label={`Novo e-mail para ${list.name}`}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            placeholder="nome@empresa.pt"
            value={value}
            onChange={event => {
              setValue(event.target.value);
              setError(null);
            }}
            className={cn(FIELD, 'pl-9')}
          />
        </div>
        <SettingsButton type="submit" tone="primary" disabled={isSaving || !value.trim()}>
          Adicionar
        </SettingsButton>
      </form>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-[13px] leading-5 text-destructive"
        >
          {error}
        </p>
      )}
      <div className="mt-2">
        {list.entries.map(entry => (
          <Row
            key={entry.id}
            title={
              <span className={cn('break-all', !entry.is_active && 'text-rz-muted')}>
                {entry.email}
              </span>
            }
          >
            <IconButton
              icon={Trash2}
              label={`Tirar ${entry.email} de ${list.name}`}
              disabled={isSaving}
              onClick={() => onRemove(entry)}
            />
            <SettingsSwitch
              checked={entry.is_active}
              disabled={isSaving}
              onCheckedChange={() => onToggle(entry)}
              label={`Enviar para ${entry.email}`}
            />
          </Row>
        ))}
      </div>
    </>
  );
};
