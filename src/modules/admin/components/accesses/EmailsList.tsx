import React from 'react';
import type { Credential } from '../../lib/credentials';
import type { EmailRowData } from '../../lib/emailRows';
import { EMAIL_GRID, EmailRow } from './EmailRow';

interface EmailsListProps {
  rows: EmailRowData[];
  isLoading: boolean;
  isError: boolean;
  showCompany: boolean;
  openId: string | null;
  canManage: boolean;
  onOpen: (credentialId: string) => void;
  handlers: (credential: Credential) => {
    onLink: () => void;
    onPeople: () => void;
    onEdit: () => void;
    onDelete: () => void;
  };
}

/** A tabela dos emails: cabeçalho e uma linha curta por caixa (os detalhes abrem ao lado). */
export const EmailsList: React.FC<EmailsListProps> = ({
  rows,
  isLoading,
  isError,
  showCompany,
  openId,
  canManage,
  onOpen,
  handlers,
}) => {
  if (isLoading) {
    return (
      <div className="space-y-2 p-4">
        {[0, 1, 2, 3, 4].map(key => (
          <div key={key} className="h-11 animate-pulse rounded-xl bg-rz-canvas" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="px-6 py-12 text-center text-[14px] text-rz-muted">
        {isError ? 'Não foi possível carregar os emails.' : 'Sem emails com estes filtros.'}
      </p>
    );
  }
  return (
    <>
      <div
        className={`${EMAIL_GRID} hidden border-b border-rz-line px-4 py-2 text-[11.5px] font-semibold uppercase tracking-wide text-rz-muted md:grid`}
        aria-hidden
      >
        <span>Email ({rows.length})</span>
        <span>Pessoas</span>
        <span>Palavra-passe</span>
        <span>Webmail</span>
        <span />
      </div>
      <ul className="divide-y divide-rz-line">
        {rows.map(row => (
          <EmailRow
            key={row.credential.id}
            {...row}
            showCompany={showCompany}
            selected={row.credential.id === openId}
            canManage={canManage}
            onOpen={() => onOpen(row.credential.id)}
            {...handlers(row.credential)}
          />
        ))}
      </ul>
    </>
  );
};
