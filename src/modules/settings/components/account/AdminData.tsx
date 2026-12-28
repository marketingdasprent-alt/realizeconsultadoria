import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { errorText } from '../../lib/errors';
import { FIELD } from '../../lib/styles';
import { accountService, type AdminProfile } from '../../services/accountService';
import { SettingsButton } from '../controls';
import { Field } from '../dialogs';
import { LoadError, Skeleton } from '../primitives';

const KEY = ['settings', 'admin-profile'] as const;

const AdminForm: React.FC<{ profile: AdminProfile }> = ({ profile }) => {
  const qc = useQueryClient();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const save = useMutation({
    mutationFn: () => accountService.saveProfile({ name, phone }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast({ title: 'Dados guardados' });
    },
    onError: error =>
      toast({
        title: 'Os dados não foram guardados',
        description: errorText(error),
        variant: 'destructive',
      }),
  });
  const changed = name.trim() !== profile.name || phone.trim() !== profile.phone;

  return (
    <form
      className="max-w-[560px] space-y-4"
      onSubmit={event => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <Field label="Nome" htmlFor="admin-name">
        <input
          id="admin-name"
          autoComplete="name"
          value={name}
          onChange={event => setName(event.target.value)}
          className={FIELD}
        />
      </Field>
      <Field label="Email" htmlFor="admin-email">
        <input id="admin-email" value={profile.email} disabled className={FIELD} />
      </Field>
      <Field label="Telefone" htmlFor="admin-phone">
        <input
          id="admin-phone"
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={event => setPhone(event.target.value)}
          className={FIELD}
        />
      </Field>
      <SettingsButton
        type="submit"
        tone="primary"
        isPending={save.isPending}
        disabled={!changed || !name.trim()}
      >
        Guardar
      </SettingsButton>
    </form>
  );
};

/** Conta só de administrador: não tem ficha de colaborador, edita aqui o nome e o telefone. */
export const AdminData: React.FC = () => {
  const { data, isError, refetch } = useQuery({
    queryKey: KEY,
    queryFn: accountService.getProfile,
  });
  if (isError) return <LoadError what="os seus dados" onRetry={() => void refetch()} />;
  if (!data) return <Skeleton rows={3} />;
  return <AdminForm profile={data} />;
};
