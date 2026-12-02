import React, { Suspense } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { PrintPreviewHost } from '@/components/admin/PrintPreviewHost';
import { useAdminTheme } from '@/components/layout/useAdminTheme';
import { WorkspacePage } from '@/modules/workspace/components/WorkspacePage';
import { EmployeeRecordView, type LeadingTab } from '../components/employee/EmployeeRecordView';
import { PersonAbout } from '../components/person/PersonAbout';
import { PersonHeader } from '../components/person/PersonHeader';
import { workspaceEmployeeRoutes } from '../hooks/useEmployeeRoutes';

/** Chave do Diretório de administração (a lista com inativos e sem conta). Nunca é guardada no aparelho. */
const DIRECTORY_KEY = ['admin', 'people-directory'];

const ABOUT_TAB = 'sobre';
const LEADING_TABS: readonly LeadingTab[] = [
  { value: ABOUT_TAB, label: 'Sobre', render: employee => <PersonAbout employee={employee} /> },
];

/**
 * Ficha de um colaborador dentro de Colaboradores (`/colaborador/pessoas/ficha/:employeeId`; sem
 * id, `/colaborador/pessoas/novo`): o perfil de colega com os separadores da ficha. Só chega aqui
 * quem passa o `EmployeesAdminGate`.
 */
const PersonRecordPage: React.FC = () => {
  const { employeeId } = useParams<{ employeeId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const routes = workspaceEmployeeRoutes;
  useAdminTheme(true);

  return (
    <WorkspacePage width="full" className="max-w-[1600px]">
      {employeeId && (
        <Link
          to={routes.list}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-rz-muted hover:text-rz-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Colaboradores
        </Link>
      )}
      <Suspense
        fallback={<div className="py-16 text-center text-sm text-rz-muted">A carregar…</div>}
      >
        <EmployeeRecordView
          key={employeeId ?? 'novo'}
          employeeId={employeeId}
          defaultCompanyId={params.get('empresa') ?? undefined}
          onBack={() => navigate(routes.list)}
          onCreated={newId => navigate(routes.record(newId))}
          onChanged={() => queryClient.invalidateQueries({ queryKey: DIRECTORY_KEY })}
          tab={params.get('tab')}
          onTabChange={next =>
            setParams(
              previous => {
                const updated = new URLSearchParams(previous);
                if (next === ABOUT_TAB) updated.delete('tab');
                else updated.set('tab', next);
                return updated;
              },
              { replace: true }
            )
          }
          leadingTabs={LEADING_TABS}
          profileLabel="Ficha"
          renderHeader={({ employee, onChanged }) => (
            <PersonHeader employee={employee} onChanged={onChanged} />
          )}
        />
      </Suspense>
      <PrintPreviewHost />
    </WorkspacePage>
  );
};

export default PersonRecordPage;
