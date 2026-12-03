import React, { type ReactNode } from 'react';
import { CompanySelect } from '@/components/admin/CompanySelect';
import { sortCompanies } from '@/lib/companyName';
import { cn } from '@/lib/utils';
import { useCompanyScope } from '../../context/CompanyScopeContext';
import { NO_COMPANY } from '../../lib/credentials';

interface CompanyRailProps {
  companies: readonly { id: string; name: string }[];
  /** 'all', o id de uma empresa ou NO_COMPANY. */
  value: string;
  onChange: (companyId: string) => void;
  /** Quantos itens tem cada empresa (chaves: 'all', id, NO_COMPANY). Sem isto, não há números. */
  counts?: Map<string, number>;
  /** Mostra «Outro (sem empresa)» (só fora de um âmbito de empresas). */
  withNoCompany?: boolean;
}

const itemClass = (active: boolean) =>
  cn(
    'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left transition-colors',
    active ? 'bg-rz-primary-soft text-rz-primary' : 'hover:bg-rz-canvas'
  );

/**
 * As empresas numa coluna à esquerda (no telemóvel, a escolha normal com pesquisa). Com 16
 * empresas e centenas de itens, escolher a empresa primeiro evita a lista sem fim.
 */
export const CompanyRail: React.FC<CompanyRailProps> = ({
  companies,
  value,
  onChange,
  counts,
  withNoCompany = false,
}) => {
  const options = [
    { id: 'all', name: 'Todas as empresas' },
    ...sortCompanies(companies),
    ...(withNoCompany ? [{ id: NO_COMPANY, name: 'Outro (sem empresa)' }] : []),
  ].filter(o => !counts || o.id === 'all' || o.id === value || (counts.get(o.id) ?? 0) > 0);

  return (
    <>
      <CompanySelect
        companies={companies}
        value={value}
        onChange={onChange}
        allLabel="Todas as empresas"
        extra={withNoCompany ? [{ id: NO_COMPANY, name: 'Outro (sem empresa)' }] : []}
        aria-label="Empresa"
        className="h-9 w-full rounded-full border-rz-line text-[13px] md:hidden"
      />
      <nav aria-label="Empresas" className="hidden min-w-0 md:block">
        <ul className="space-y-0.5">
          {options.map(option => {
            const active = option.id === value;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => onChange(option.id)}
                  aria-current={active ? 'true' : undefined}
                  className={itemClass(active)}
                >
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-[13.5px]',
                      option.id === 'all' ? 'font-bold' : 'font-semibold'
                    )}
                  >
                    {option.name}
                  </span>
                  {counts && (
                    <span className="shrink-0 text-[12px] font-medium text-rz-muted">
                      {counts.get(option.id) ?? 0}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
};

interface CompanyLayoutProps extends CompanyRailProps {
  children: ReactNode;
}

/** Empresas à esquerda e o conteúdo à direita; com uma empresa só no menu, só o conteúdo. */
export const CompanyLayout: React.FC<CompanyLayoutProps> = ({ children, ...rail }) => {
  const scope = useCompanyScope();
  if (scope.singleCompanyId) return <>{children}</>;
  return (
    <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:items-start">
      <div className="md:sticky md:top-4">
        <CompanyRail {...rail} withNoCompany={rail.withNoCompany && !scope.ids} />
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </div>
  );
};
