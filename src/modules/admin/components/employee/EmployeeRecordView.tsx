import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useEmployeeDocuments } from '@/modules/documents/hooks/useEmployeeDocuments';
import { useEmployeeAvatars } from '../../hooks/useEmployeeAvatars';
import { allowedRecordTabs, resolveRecordTab } from '../../lib/employeeRecordTabs';
import EmployeeGeneralTab, { type EmployeeRecord, type ManagerScope } from './EmployeeGeneralTab';
import EmployeeVacationTab from './EmployeeVacationTab';
import EmployeeDocumentsTab from './EmployeeDocumentsTab';
import EmployeeAttachmentsTab from './EmployeeAttachmentsTab';
import EmployeeEmailsTab from './EmployeeEmailsTab';
import EmployeeFoldersTab from './EmployeeFoldersTab';
import EmployeePayslipsTab from './EmployeePayslipsTab';
import EmployeeFinanceHistoryTab from './EmployeeFinanceHistoryTab';
import { EmployeeContractCard } from './EmployeeContractCard';
import { EmployeeProfileHeader } from './EmployeeProfileHeader';
import { EmployeeDocumentAlerts } from './EmployeeDocumentAlerts';
import { useSalaryBlocked } from '../../hooks/useSalaryBlocked';

interface Company {
  id: string;
  name: string;
  /** Entidade patronal PRIMAVERA por omissão. */
  primavera_company: string | null;
}

/** Separador acrescentado à frente do Perfil por quem usa a ficha (por exemplo «Sobre»). */
export interface LeadingTab {
  value: string;
  label: string;
  /** O conteúdo do separador, a partir do colaborador já carregado. */
  render: (employee: EmployeeRecord) => ReactNode;
}

export interface EmployeeRecordViewProps {
  /** Id da ficha; sem id é a criação de um colaborador novo. */
  employeeId?: string;
  /** Colaborador novo: a empresa que já vem escolhida. */
  defaultCompanyId?: string;
  onBack: () => void;
  onCreated: (employeeId: string) => void;
  /**
   * Separador pedido (por exemplo de `?tab=`; `null` = sem pedido, abre o Perfil). Com `undefined`
   * o separador fica em estado local; para o controlar, passa-se sempre um valor (e `onTabChange`).
   */
  tab?: string | null;
  onTabChange?: (tab: string) => void;
  /** Depois de guardar, mover, ativar ou desativar (para atualizar listas fora da ficha). */
  onChanged?: () => void;
  /** Substitui o cabeçalho de hoje (fotografia, contactos e menu de ações). */
  renderHeader?: (args: { employee: EmployeeRecord; onChanged: () => void }) => ReactNode;
  /** Separadores à frente do Perfil (só ao editar); o primeiro abre quando não se pede nenhum. */
  leadingTabs?: readonly LeadingTab[];
  /** Nome do separador do formulário (omissão: Perfil). */
  profileLabel?: string;
}

/**
 * Ficha do colaborador: cabeçalho com a fotografia, contactos e ações; separadores Perfil,
 * Férias, Documentos, Recibos, Financeiro, Anexos, Emails e Pastas. Sem id é a criação de um
 * colaborador novo. Quem a usa decide para onde se volta e onde se abre a ficha criada.
 */
export const EmployeeRecordView = ({
  employeeId: id,
  defaultCompanyId,
  onBack,
  onCreated,
  tab,
  onTabChange,
  onChanged,
  renderHeader,
  leadingTabs = [],
  profileLabel = 'Perfil',
}: EmployeeRecordViewProps) => {
  const { toast } = useToast();
  const permissions = useAdminPermissions();
  const avatarOf = useEmployeeAvatars();

  const isEditMode = !!id;
  // «novo» não é um id (é a rota de criação escrita no sítio errado): não há ficha nem pedidos à base
  const recordId = id && id !== 'novo' ? id : null;
  const [isLoading, setIsLoading] = useState(true);
  const [employee, setEmployee] = useState<EmployeeRecord | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  // Falhou a leitura da ficha (rede, servidor): diferente de a ficha não existir.
  const [loadFailed, setLoadFailed] = useState(false);
  const [localTab, setLocalTab] = useState<string | null>(null);
  // Validades e documentos por aprovar (aviso no topo); volta a ler ao mudar de separador.
  const documents = useEmployeeDocuments(recordId);

  // Com alcance de equipa, cada funcionalidade vale só para quem está abaixo na chefia.
  const canEdit = !!id && permissions.canExecuteTopicFor('employees', 'edit', id);
  const canVacation = !!id && permissions.canExecuteTopicFor('employees', 'vacation', id);
  // Sem acesso a salários: sem Recibos nem Financeiro (a base já não lhe devolve esses dados).
  const { blocked: salaryBlocked } = useSalaryBlocked();
  const canFinance = canEdit && !salaryBlocked;
  const outOfScope =
    !!id &&
    !permissions.isLoading &&
    !permissions.canViewTopicFor('employees', 'view', id) &&
    permissions.scopeOf('employees', 'view') === 'team';
  const leading = isEditMode ? leadingTabs : [];
  const activeTab = resolveRecordTab(
    tab === undefined ? localTab : tab,
    allowedRecordTabs({
      isEditMode,
      canEdit,
      canVacation,
      canFinance: !salaryBlocked,
      extra: leading.map(item => item.value),
    }),
    leading[0]?.value ?? 'perfil'
  );
  const changeTab = (next: string) => {
    if (tab === undefined) setLocalTab(next);
    onTabChange?.(next);
  };

  // Criar ou editar só na equipa: o responsável direto escolhe-se entre a própria pessoa e a equipa.
  const { scopeOf, teamEmployeeIds, ownEmployeeIds } = permissions;
  const managerScope = useMemo<ManagerScope | null>(
    () =>
      scopeOf('employees', id ? 'edit' : 'create') === 'team'
        ? { allowedIds: new Set([...ownEmployeeIds, ...teamEmployeeIds]), ownEmployeeIds }
        : null,
    [scopeOf, id, teamEmployeeIds, ownEmployeeIds]
  );

  const fetchData = useCallback(async () => {
    try {
      const [companiesRes, employeeRes] = await Promise.all([
        supabase
          .from('companies')
          .select('id, name, primavera_company')
          .eq('is_active', true)
          .order('name'),
        recordId
          ? supabase.from('employees').select('*, companies(name)').eq('id', recordId).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (companiesRes.error) throw companiesRes.error;
      if (employeeRes.error) throw employeeRes.error;
      setCompanies(companiesRes.data || []);
      setEmployee(employeeRes.data as EmployeeRecord | null);
      setLoadFailed(false);
    } catch (error: unknown) {
      setLoadFailed(true);
      toast({
        title: 'Erro',
        description: error instanceof Error ? error.message : 'Não foi possível carregar a ficha.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [recordId, toast]);

  useEffect(() => {
    setIsLoading(true);
    fetchData();
  }, [fetchData]);

  // Guardar fica na ficha (atualizada), em vez de voltar à lista.
  const refresh = () => {
    fetchData();
    onChanged?.();
  };
  const handleSaved = () => {
    toast({ title: 'Alterações guardadas' });
    refresh();
  };
  const handleCreated = (newId: string) => {
    onChanged?.();
    onCreated(newId);
  };

  if (isLoading || permissions.isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-rz-primary" />
      </div>
    );
  }

  if (outOfScope) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
        <h1 className="text-xl font-bold">Esta ficha não é da sua equipa</h1>
        <p className="text-sm text-rz-muted">
          O seu acesso a colaboradores está limitado a quem está abaixo de si na chefia.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-2 rounded-full bg-rz-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-rz-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rz-primary/40"
        >
          Voltar aos colaboradores
        </button>
      </div>
    );
  }

  // Não foi possível ler a ficha: tentar de novo (não é o mesmo que a ficha não existir).
  if (isEditMode && !employee && loadFailed) {
    return (
      <div
        role="alert"
        className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center"
      >
        <h1 className="text-xl font-bold">Não foi possível abrir a ficha</h1>
        <p className="text-sm text-rz-muted">Verifique a ligação e tente outra vez.</p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              fetchData();
            }}
            className="rounded-full bg-rz-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-rz-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rz-primary/40"
          >
            Tentar outra vez
          </button>
          <button
            type="button"
            onClick={onBack}
            className="rounded-full px-5 py-2.5 text-sm font-semibold text-rz-muted ring-1 ring-rz-line hover:bg-rz-canvas hover:text-rz-ink"
          >
            Voltar aos colaboradores
          </button>
        </div>
      </div>
    );
  }

  // Ficha que não existe ou que a pessoa não pode ver (antes mostrava «Novo colaborador»).
  if (isEditMode && !employee) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
        <h1 className="text-xl font-bold">Este colaborador não existe ou não tem acesso</h1>
        <p className="text-sm text-rz-muted">
          Pode ter sido eliminado, ou a ficha não é de uma empresa que possa gerir.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-2 rounded-full bg-rz-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-rz-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rz-primary/40"
        >
          Voltar aos colaboradores
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {isEditMode && employee ? (
        <>
          {renderHeader ? (
            renderHeader({ employee, onChanged: refresh })
          ) : (
            <EmployeeProfileHeader
              employee={employee}
              avatarUrl={avatarOf(employee.user_id)}
              onChanged={refresh}
              onBack={onBack}
            />
          )}
          {canEdit && (
            <EmployeeDocumentAlerts
              documents={documents.all}
              onShowDocuments={() => changeTab('documentos')}
            />
          )}
        </>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-full text-rz-muted hover:bg-white hover:text-rz-ink"
            aria-label="Voltar aos colaboradores"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight">
              Novo colaborador
            </h1>
            <p className="text-[14px] text-rz-muted">
              Depois de criar, a ficha abre com as férias, documentos e anexos.
            </p>
          </div>
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={next => {
          changeTab(next);
          documents.refetch();
        }}
        className="w-full"
      >
        {isEditMode && (
          <TabsList aria-label="Secções da ficha" className="mb-4 h-auto flex-wrap justify-start">
            {leading.map(item => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
              </TabsTrigger>
            ))}
            <TabsTrigger value="perfil">{profileLabel}</TabsTrigger>
            {canVacation && <TabsTrigger value="ferias">Férias</TabsTrigger>}
            {canEdit && <TabsTrigger value="documentos">Documentos</TabsTrigger>}
            {canFinance && <TabsTrigger value="recibos">Recibos</TabsTrigger>}
            {canFinance && <TabsTrigger value="financeiro">Financeiro</TabsTrigger>}
            {canEdit && <TabsTrigger value="anexos">Anexos</TabsTrigger>}
            {canEdit && <TabsTrigger value="emails">Emails</TabsTrigger>}
            {canEdit && <TabsTrigger value="pastas">Pastas</TabsTrigger>}
          </TabsList>
        )}

        {leading.map(item => (
          <TabsContent key={item.value} value={item.value} className="mt-0">
            {employee && item.render(employee)}
          </TabsContent>
        ))}

        <TabsContent value="perfil" className="mt-0">
          <EmployeeGeneralTab
            employee={employee}
            companies={companies}
            defaultCompanyId={defaultCompanyId}
            isEditMode={isEditMode}
            onSaved={handleSaved}
            onMoved={refresh}
            onCreated={handleCreated}
            onBack={onBack}
            managerScope={managerScope}
          />
        </TabsContent>

        {isEditMode && employee && canVacation && (
          <TabsContent value="ferias" className="mt-0">
            <EmployeeVacationTab employeeId={employee.id} employeeName={employee.name} />
          </TabsContent>
        )}
        {isEditMode && employee && canEdit && (
          <>
            <TabsContent value="documentos" className="mt-0">
              <EmployeeDocumentsTab employeeId={employee.id} />
            </TabsContent>
            {canFinance && (
              <>
                <TabsContent value="recibos" className="mt-0">
                  <EmployeePayslipsTab employeeId={employee.id} />
                </TabsContent>
                <TabsContent value="financeiro" className="mt-0">
                  <div className="space-y-4">
                    <EmployeeContractCard employeeId={employee.id} />
                    <EmployeeFinanceHistoryTab employeeId={employee.id} />
                  </div>
                </TabsContent>
              </>
            )}
            <TabsContent value="anexos" className="mt-0">
              <EmployeeAttachmentsTab employeeId={employee.id} />
            </TabsContent>
            <TabsContent value="emails" className="mt-0">
              <EmployeeEmailsTab employeeId={employee.id} />
            </TabsContent>
            <TabsContent value="pastas" className="mt-0">
              <EmployeeFoldersTab employeeId={employee.id} />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
};
