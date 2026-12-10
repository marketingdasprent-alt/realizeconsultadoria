import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileUp, Loader2, Lock, Search } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useEmployees } from '@/hooks/useEmployees';
import { matchesSearch } from '@/lib/utils';
import EmployeeFinancialTab from '../components/employee/EmployeeFinancialTab';
import { ImportPayslipsDialog } from '../components/employees/ImportPayslipsDialog';
import { useCompanyScope } from '../context/CompanyScopeContext';
import { useSalaryBlocked } from '../hooks/useSalaryBlocked';
import { inScope } from '../lib/companyScope';
import { companiesOf, companyName } from '../lib/employeeView';

/**
 * Financeiro: o processamento do mês (vencimento, subsídio, Cartão DÁ, km e ajudas de custo,
 * descontos), copiar do mês anterior, Excel, imprimir e importar os recibos.
 */
const FinancePageContent = () => {
  const { canExecuteTopic } = useAdminPermissions();
  const { employees, isLoading } = useEmployees();
  const [params, setParams] = useSearchParams();
  const [importOpen, setImportOpen] = useState(false);
  const scope = useCompanyScope();
  const search = params.get('q') || '';
  const urlCompanyId = params.get('empresa') || 'all';

  const setParam = (key: string, value: string, fallback: string) =>
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        if (value === fallback) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true }
    );

  // O menu pode limitar a uma empresa ou grupo: só as pessoas e empresas dessa escolha.
  const active = useMemo(
    () => employees.filter(e => e.is_active && inScope(scope.ids, e.company_id)),
    [employees, scope.ids]
  );
  const companies = useMemo(() => companiesOf(active), [active]);
  // Uma empresa só no menu manda; senão vale o filtro do endereço, se ainda estiver na escolha.
  const companyId =
    scope.singleCompanyId ??
    (urlCompanyId !== 'all' && companies.some(c => c.id === urlCompanyId) ? urlCompanyId : 'all');
  const visible = useMemo(() => {
    const iban = search.replace(/\s/g, '').toLowerCase();
    return active
      .filter(e => companyId === 'all' || e.company_id === companyId)
      .filter(
        e =>
          matchesSearch(e.name, search) ||
          matchesSearch(companyName(e), search) ||
          (!!iban && (e.iban || '').replace(/\s/g, '').toLowerCase().includes(iban))
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  }, [active, search, companyId]);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Financeiro"
        description="Vencimentos, subsídios, ajudas de custo e descontos do mês"
      />

      <CompanyScopeNotice />

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-full bg-white px-4 text-rz-muted ring-1 ring-rz-line focus-within:ring-rz-primary/40">
          <Search className="h-4 w-4 shrink-0" />
          <input
            type="search"
            autoComplete="off"
            value={search}
            onChange={event => setParam('q', event.target.value, '')}
            placeholder="Procurar por nome, IBAN ou empresa"
            className="w-full bg-transparent text-[14px] text-rz-ink outline-none placeholder:text-rz-muted"
          />
        </label>
        {!scope.singleCompanyId && (
          <Select value={companyId} onValueChange={value => setParam('empresa', value, 'all')}>
            <SelectTrigger className="h-10 w-full rounded-full bg-white sm:w-[230px]">
              <SelectValue placeholder="Empresa" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as empresas</SelectItem>
              {companies.map(company => (
                <SelectItem key={company.id} value={company.id}>
                  {company.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <EmployeeFinancialTab
        employees={visible}
        isLoading={isLoading}
        searchTerm={search}
        actions={
          canExecuteTopic('employees', 'edit') && (
            <Button variant="outline" className="rounded-full" onClick={() => setImportOpen(true)}>
              <FileUp className="h-4 w-4" /> Importar recibos
            </Button>
          )
        }
      />

      <ImportPayslipsDialog open={importOpen} onOpenChange={setImportOpen} employees={active} />
    </div>
  );
};

/** Quem está sem acesso a salários não abre o Financeiro (a base já não lhe devolve os dados). */
const FinancePage = () => {
  const { blocked, isLoading } = useSalaryBlocked();
  if (isLoading)
    return (
      <Loader2
        role="status"
        aria-label="A carregar"
        className="mx-auto mt-12 h-7 w-7 animate-spin text-muted-foreground"
      />
    );
  if (blocked)
    return (
      <div className="mx-auto mt-12 max-w-md rounded-2xl border bg-card p-6 text-center">
        <Lock className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-lg font-semibold">Sem acesso ao Financeiro</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A sua conta não tem acesso aos salários nem aos dados financeiros dos colaboradores.
        </p>
      </div>
    );
  return <FinancePageContent />;
};

export default FinancePage;
