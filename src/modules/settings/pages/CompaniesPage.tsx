import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, ChevronRight, Layers, Plus, Users } from 'lucide-react';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { ROUTES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { SearchField, SettingsButton } from '../components/controls';
import { Empty, LoadError, SettingsPage, Skeleton } from '../components/primitives';
import { useCompanyTree } from '../hooks/useCompanyTree';
import type { CompanyBranch, TreeCompany } from '../lib/companyTree';

const CompanyLine: React.FC<{ company: TreeCompany }> = ({ company }) => (
  <Link
    to={ROUTES.ADMIN.COMPANY_EDIT.replace(':id', company.id)}
    className="grid min-h-[60px] grid-cols-[18px_minmax(0,1fr)_auto_auto] items-center gap-x-4 border-b border-rz-line py-2 hover:bg-rz-ink/5 md:grid-cols-[18px_minmax(0,1fr)_160px_96px_auto]"
  >
    <Building2 className="h-[18px] w-[18px] text-rz-muted" strokeWidth={1.75} aria-hidden />
    <span className="min-w-0 break-words">
      {company.name}
      {!company.isActive && <span className="text-rz-muted"> (desativada)</span>}
      <span className="block text-[13px] leading-5 text-rz-muted md:hidden">
        {company.nif && `NIF ${company.nif}`}
      </span>
    </span>
    <span className="text-rz-muted max-md:hidden">{company.nif && `NIF ${company.nif}`}</span>
    <span className="flex items-center gap-2 tabular-nums text-rz-muted">
      {company.people !== null && (
        <>
          <Users className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">Pessoas: </span>
          {company.people}
        </>
      )}
    </span>
    <ChevronRight className="mr-1 h-4 w-4 text-rz-muted" strokeWidth={1.75} aria-hidden />
  </Link>
);

const Branch: React.FC<{ branch: CompanyBranch; hasGroups: boolean }> = ({ branch, hasGroups }) => {
  const count = branch.companies.length;
  return (
    <section className="mt-8 first:mt-0">
      {hasGroups && (
        <div className="flex min-h-9 items-center gap-3">
          {branch.group && (
            <Layers className="h-[18px] w-[18px] text-rz-muted" strokeWidth={1.75} aria-hidden />
          )}
          <h2 className="min-w-0 flex-1 break-words text-base font-semibold leading-6">
            {branch.group?.name ?? 'Sem grupo'}
          </h2>
          <span className="text-rz-muted">{count === 1 ? '1 empresa' : `${count} empresas`}</span>
        </div>
      )}
      <div className={cn(branch.group && 'ml-2 border-l border-rz-line pl-4 md:pl-6')}>
        {branch.companies.map(company => (
          <CompanyLine key={company.id} company={company} />
        ))}
      </div>
    </section>
  );
};

/** Definições → Empresas e grupos: cada grupo com as suas empresas. */
const CompaniesPage: React.FC = () => {
  const navigate = useNavigate();
  const { isSuperAdmin, canExecuteTopic } = useAdminPermissions();
  const [search, setSearch] = useState('');
  const { tree, isLoading, isError, refetch } = useCompanyTree(search);
  const hasGroups = tree.some(branch => branch.group);

  return (
    <SettingsPage
      title="Empresas e grupos"
      action={
        isSuperAdmin && (
          <div className="flex flex-wrap gap-2">
            <SettingsButton
              icon={Layers}
              onClick={() => navigate(`${ROUTES.ADMIN.COMPANIES}?tab=grupos`)}
            >
              Gerir grupos
            </SettingsButton>
            {canExecuteTopic('companies', 'manage') && (
              <SettingsButton
                tone="primary"
                icon={Plus}
                onClick={() => navigate(ROUTES.ADMIN.COMPANY_NEW)}
              >
                Nova empresa
              </SettingsButton>
            )}
          </div>
        )
      }
    >
      <SearchField
        value={search}
        onChange={setSearch}
        label="Procurar empresa"
        placeholder="Nome ou NIF"
        className="mb-6 sm:w-64"
      />
      <CompanyScopeNotice />
      {isError ? (
        <LoadError what="as empresas" onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton rows={6} />
      ) : tree.length === 0 ? (
        <Empty>Nenhuma empresa corresponde à procura.</Empty>
      ) : (
        tree.map(branch => (
          <Branch key={branch.group?.id ?? 'none'} branch={branch} hasGroups={hasGroups} />
        ))
      )}
    </SettingsPage>
  );
};

export default CompaniesPage;
