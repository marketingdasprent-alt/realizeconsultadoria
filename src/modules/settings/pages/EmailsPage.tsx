import React, { useState } from 'react';
import { ConfirmDialog } from '../components/dialogs';
import { EmailListEditor } from '../components/emails/EmailListEditor';
import {
  DepartmentIcon,
  Empty,
  LoadError,
  Section,
  SettingsPage,
  Skeleton,
} from '../components/primitives';
import { useEmailLists } from '../hooks/useEmailLists';
import type { EmailEntry, EmailList } from '../services/emailListService';

/** Definições → E-mails: para onde vai o e-mail de cada acontecimento. */
const EmailsPage: React.FC = () => {
  const { lists, isError, refetch, isSaving, add, setActive, remove } = useEmailLists();
  const [removing, setRemoving] = useState<{ list: EmailList; entry: EmailEntry } | null>(null);

  const editor = (list: EmailList) => (
    <EmailListEditor
      list={list}
      isSaving={isSaving}
      onAdd={email => add(list.id, email)}
      onToggle={entry => setActive(list.id, entry.id, !entry.is_active)}
      onRemove={entry => setRemoving({ list, entry })}
    />
  );

  return (
    <SettingsPage title="E-mails de notificação">
      {isError ? (
        <LoadError what="os e-mails" onRetry={() => void refetch()} />
      ) : !lists ? (
        <Skeleton rows={8} />
      ) : (
        <>
          <Section title="Quando alguém pede uma ausência">{editor(lists.absences)}</Section>
          <Section title="Quando alguém faz anos, às 08:00" className="mt-12">
            {editor(lists.birthdays)}
          </Section>
          <Section title="Quando chega um pedido de suporte" className="mt-12">
            {lists.support.length === 0 ? (
              <Empty>Não há departamentos de suporte ligados.</Empty>
            ) : (
              lists.support.map(list => (
                <div key={list.id} className="pt-6">
                  <h3 className="flex items-center gap-2 font-medium">
                    <DepartmentIcon name={list.name} />
                    {list.name}
                  </h3>
                  {editor(list)}
                </div>
              ))
            )}
          </Section>
        </>
      )}
      {removing && (
        <ConfirmDialog
          title={`Tirar ${removing.entry.email}?`}
          description={`Deixa de receber os e-mails de ${removing.list.name}.`}
          confirmLabel="Tirar"
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            remove(removing.list.id, removing.entry.id);
            setRemoving(null);
          }}
        />
      )}
    </SettingsPage>
  );
};

export default EmailsPage;
