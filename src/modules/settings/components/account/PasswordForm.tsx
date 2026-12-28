import React, { useContext, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { WorkspaceContext } from '@/modules/workspace/context/workspaceContext';
import { errorText } from '../../lib/errors';
import { passwordProblem } from '../../lib/password';
import { FIELD } from '../../lib/styles';
import { accountService } from '../../services/accountService';
import { SettingsButton } from '../controls';
import { Field } from '../dialogs';

const EMPTY = { current: '', next: '', repeat: '' };
const FIELDS = [
  { key: 'current', label: 'Palavra-passe atual', autoComplete: 'current-password' },
  { key: 'next', label: 'Nova palavra-passe', autoComplete: 'new-password' },
  { key: 'repeat', label: 'Repetir a nova palavra-passe', autoComplete: 'new-password' },
] as const;

export const PasswordForm: React.FC = () => {
  const isPreview = useContext(WorkspaceContext)?.isPreview ?? false;
  const [values, setValues] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const change = useMutation({
    mutationFn: () => accountService.changePassword(values.current, values.next),
    onSuccess: () => {
      setValues(EMPTY);
      toast({ title: 'Palavra-passe alterada' });
    },
    onError: error => setProblem(errorText(error)),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = passwordProblem(values.current, values.next, values.repeat);
    setProblem(found);
    if (found) return;
    if (isPreview) toast({ title: 'Pré-visualização: sem contas reais' });
    else change.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4 pt-4">
      {FIELDS.map(({ key, label, autoComplete }) => (
        <Field key={key} label={label} htmlFor={`password-${key}`}>
          <input
            id={`password-${key}`}
            type="password"
            autoComplete={autoComplete}
            value={values[key]}
            onChange={event => {
              setValues(current => ({ ...current, [key]: event.target.value }));
              setProblem(null);
            }}
            className={FIELD}
          />
        </Field>
      ))}
      {problem && (
        <p role="alert" className="text-rose-600 dark:text-rose-400">
          {problem}
        </p>
      )}
      <SettingsButton
        type="submit"
        tone="primary"
        isPending={change.isPending}
        disabled={!values.current || !values.next || !values.repeat}
      >
        Mudar
      </SettingsButton>
    </form>
  );
};
