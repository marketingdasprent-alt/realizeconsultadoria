import React, { useId, useState } from 'react';
import { FIELD, SELECT, TEXTAREA } from '../../lib/styles';
import type { Notice, NoticeInput } from '../../services/noticeService';
import { Field, FormDialog } from '../dialogs';

const EVERYONE = 'all';

interface NoticeDialogProps {
  notice: Notice | null;
  companies: { id: string; name: string }[];
  /** Só quem gere a plataforma toda publica para todas as empresas. */
  canReachEveryone: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (input: NoticeInput) => void;
}

export const NoticeDialog: React.FC<NoticeDialogProps> = ({
  notice,
  companies,
  canReachEveryone,
  isPending,
  onClose,
  onSubmit,
}) => {
  const id = useId();
  const [title, setTitle] = useState(notice?.title ?? '');
  const [message, setMessage] = useState(notice?.message ?? '');
  const [companyId, setCompanyId] = useState(
    notice?.company_id ??
      (canReachEveryone ? EVERYONE : companies.length === 1 ? companies[0].id : '')
  );
  return (
    <FormDialog
      title={notice ? 'Editar aviso' : 'Novo aviso'}
      submitLabel={notice ? 'Guardar' : 'Publicar'}
      isPending={isPending}
      canSubmit={!!title.trim() && !!message.trim() && !!companyId}
      onClose={onClose}
      onSubmit={() =>
        onSubmit({
          title: title.trim(),
          message: message.trim(),
          company_id: companyId === EVERYONE ? null : companyId,
        })
      }
    >
      <Field label="Título" htmlFor={`${id}-title`}>
        <input
          id={`${id}-title`}
          className={FIELD}
          value={title}
          onChange={event => setTitle(event.target.value)}
        />
      </Field>
      <Field label="Mensagem" htmlFor={`${id}-text`}>
        <textarea
          id={`${id}-text`}
          rows={5}
          className={TEXTAREA}
          value={message}
          onChange={event => setMessage(event.target.value)}
        />
      </Field>
      <Field label="Quem vê" htmlFor={`${id}-company`}>
        <select
          id={`${id}-company`}
          className={SELECT}
          value={companyId}
          onChange={event => setCompanyId(event.target.value)}
        >
          {canReachEveryone ? (
            <option value={EVERYONE}>Todas as empresas</option>
          ) : (
            <option value="">Escolher empresa</option>
          )}
          {companies.map(company => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
      </Field>
    </FormDialog>
  );
};
