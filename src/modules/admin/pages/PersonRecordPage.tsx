import React from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
const DIRECTORY_KEY = ['admin', 'people-directory'] as const;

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
  const location = useLocation();
  // Quem veio da vista «Tabela» (com filtros) volta a ela; senão, ao Diretório
  const from = (location.state as { from?: unknown } | null)?.from;
  const listPath =
    typeof from === 'string' && from.startsWith(`${routes.list}?`) ? from : routes.list;
  useAdminTheme(true);

  return (
    <WorkspacePage width="full" className="max-w-[1600px]">
      {employeeId && (
        <Link
          to={listPath}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-rz-muted hover:text-rz-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Colaboradores
        </Link>
      )}
      <EmployeeRecordView
        key={employeeId ?? 'novo'}
        employeeId={employeeId}
        defaultCompanyId={params.get('empresa') ?? undefined}
        onBack={() => navigate(listPath)}
        onCreated={newId => navigate(routes.record(newId))}
        onChanged={() => queryClient.invalidateQueries({ queryKey: [...DIRECTORY_KEY] })}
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
      <PrintPreviewHost />
    </WorkspacePage>
  );
};

export default PersonRecordPage;
