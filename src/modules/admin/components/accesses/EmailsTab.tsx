import React, { useEffect, useMemo, useState } from 'react';
import { useCompanyScope } from '../../context/CompanyScopeContext';
import DeleteConfirmDialog from '@/components/admin/DeleteConfirmDialog';
import { useScopedCredentials } from '../../hooks/useCredentials';
import { useEmailActions } from '../../hooks/useEmailActions';
import { countByCompany } from '../../lib/companyCounts';
import { isDepartmentCategory, type Credential } from '../../lib/credentials';
import {
  buildEmailRows,
  countStates,
  filterEmailRows,
  suggestedEmails,
  withoutPersonalEmail,
  type EmailFilters,
} from '../../lib/emailRows';
import { CompanyLayout } from './CompanyRail';
import { EmailDetailPanel } from './EmailDetailPanel';
import { EmailPeopleDialog } from './EmailPeopleDialog';
import { EmailsList } from './EmailsList';
import { EmailsToolbar } from './EmailsToolbar';
import { MissingPeopleNotice } from './MissingPeopleNotice';
import { AccessPanel } from './panel/AccessPanel';
import type { AccessPanelTarget } from './panel/useAccessForm';

/** Acessos → Emails: empresas à esquerda; cada caixa, de quem é e se está ligada ao Webmail. */
export const EmailsTab: React.FC<{ canManage: boolean }> = ({ canManage }) => {
  const data = useScopedCredentials();
  const scope = useCompanyScope();
  const actions = useEmailActions(data.refresh);
  const [filters, setFilters] = useState<EmailFilters>({
    search: '',
    companyId: 'all',
    type: 'all',
    state: 'all',
  });
  // Mudar de empresa no menu limpa o filtro de empresa desta aba (senão ficava escondido e a lista vazia).
  useEffect(() => setFilters(f => ({ ...f, companyId: 'all' })), [scope.scope]);
  const [panel, setPanel] = useState<AccessPanelTarget | null>(null);
  const [peopleOf, setPeopleOf] = useState<Credential | null>(null);
  const [toDelete, setToDelete] = useState<Credential | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = useMemo(() => buildEmailRows(data), [data]);
  const scoped = useMemo(
    () => filterEmailRows(rows, { ...filters, state: 'all' }),
    [rows, filters]
  );
  const list = filters.state === 'all' ? scoped : scoped.filter(r => r.state === filters.state);
  const counts = countStates(scoped);
  const missing = withoutPersonalEmail(data, filters.companyId);
  const perCompany = useMemo(
    () =>
      countByCompany(
        filterEmailRows(rows, { ...filters, companyId: 'all' }),
        r => r.credential.company_id
      ),
    [rows, filters]
  );
  const open = openId ? (rows.find(r => r.credential.id === openId) ?? null) : null;
  const handlers = (credential: Credential) => ({
    onLink: () => void actions.link(credential),
    onPeople: () => setPeopleOf(credential),
    onEdit: () => setPanel({ credential }),
    onDelete: () => setToDelete(credential),
  });

  return (
    <CompanyLayout
      companies={data.companies}
      value={filters.companyId}
      onChange={companyId => setFilters(current => ({ ...current, companyId }))}
      counts={perCompany}
      withNoCompany
    >
      <MissingPeopleNotice
        people={missing}
        what="com conta na app mas sem email pessoal"
        suggest={employee => suggestedEmails(employee, data.credentials)}
        onLink={(employee, credential) => void actions.associate(employee, credential)}
        canManage={canManage}
        onCreate={employee =>
          setPanel({
            kind: 'email_personal',
            companyId: employee.company_id,
            employeeId: employee.id,
          })
        }
      />
      <section className="overflow-hidden rounded-[28px] bg-white shadow-rz-soft ring-1 ring-rz-line">
        <EmailsToolbar
          filters={filters}
          counts={counts}
          canManage={canManage}
          bulk={actions.bulk}
          onChange={patch => setFilters(current => ({ ...current, ...patch }))}
          onLinkAll={() =>
            void actions.linkAll(scoped.filter(r => r.state === 'pending').map(r => r.credential))
          }
          onNew={() => setPanel({ kind: 'email_personal' })}
        />
        <EmailsList
          rows={list}
          isLoading={data.isLoading}
          isError={data.isError}
          showCompany={filters.companyId === 'all'}
          openId={openId}
          canManage={canManage}
          onOpen={setOpenId}
          handlers={handlers}
        />
      </section>

      <EmailDetailPanel
        row={open}
        linking={!!open && actions.linking.has(open.credential.id)}
        canManage={canManage}
        onClose={() => setOpenId(null)}
        {...(open ? handlers(open.credential) : NO_HANDLERS)}
      />
      <AccessPanel
        target={panel}
        data={data}
        onClose={() => setPanel(null)}
        onSaved={() => void data.refresh()}
      />
      <EmailPeopleDialog
        credential={peopleOf}
        mode={
          peopleOf && isDepartmentCategory(peopleOf.access_categories?.name)
            ? 'department'
            : 'personal'
        }
        shares={peopleOf ? (data.shares.get(peopleOf.id) ?? []) : []}
        employees={data.employees}
        companies={data.companies}
        onClose={() => setPeopleOf(null)}
        onSave={actions.savePeople}
      />
      <DeleteConfirmDialog
        open={!!toDelete}
        onOpenChange={open => !open && setToDelete(null)}
        title="Eliminar email"
        description="O acesso sai da lista e a caixa deixa de aparecer no Webmail de quem a tinha."
        itemName={toDelete?.username}
        onConfirm={async () => {
          if (toDelete) await actions.remove(toDelete);
          if (toDelete?.id === openId) setOpenId(null);
          setToDelete(null);
        }}
      />
    </CompanyLayout>
  );
};

const NO_HANDLERS = { onLink: () => {}, onPeople: () => {}, onEdit: () => {}, onDelete: () => {} };
