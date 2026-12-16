import { useContext, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import { useAuth } from '@/contexts/AuthContext';
import { useSupportDepartments } from '@/hooks/useSupportDepartments';
import { useAdminTickets } from '@/hooks/useAdminTickets';
import { NewTicketDialog } from '@/modules/support/components/NewTicketDialog';
import { WorkspaceContext } from '@/modules/workspace/context/workspaceContext';
import { SupportDesk } from '../components/support/SupportDesk';
import { useCompanyScope } from '../context/CompanyScopeContext';
import { inScope } from '../lib/companyScope';

/**
 * Suporte (admin): tudo numa só página. A fila de todos os departamentos a que o admin tem
 * acesso, mais os pedidos que a própria pessoa abriu (fila "Pedidos que fiz") e o botão
 * "Novo pedido", sem ir a outra aba.
 */
const SupportTicketsPage = () => {
  const {
    departments,
    isLoading: loadingDepartments,
    canAccessDepartment,
    isSuperAdmin,
    userDepartmentIds,
  } = useSupportDepartments();
  const { tickets, isLoading, refetch, updateTicketStatus } = useAdminTickets();
  const { ids: scopeIds } = useCompanyScope();
  // Fora do Workspace (sem ficha de colaborador) não há "Novo pedido" nem "Pedidos que fiz".
  const { role } = useAuth();
  const workspace = useContext(WorkspaceContext);
  const employeeId = workspace?.user.employeeId ?? null;
  const [, setParams] = useSearchParams();
  const [isNewOpen, setIsNewOpen] = useState(false);

  // Departamento a que se tem acesso e empresa ou grupo escolhido no menu: é o que a pessoa trata.
  const accessible = useMemo(
    () =>
      tickets.filter(
        ticket => canAccessDepartment(ticket.department_id) && inScope(scopeIds, ticket.company_id)
      ),
    [tickets, canAccessDepartment, scopeIds]
  );
  // Referência estável: a equipa de cada departamento só é recalculada quando isto muda.
  const ownDepartments = useMemo(
    () => departments.filter(d => isSuperAdmin || userDepartmentIds.includes(d.id)),
    [departments, isSuperAdmin, userDepartmentIds]
  );
  // Os pedidos próprios aparecem na fila "Pedidos que fiz". Os de um departamento que a pessoa
  // não trata só aí e só para leitura (não entram nas outras filas, contagens nem equipa).
  const ownTickets = useMemo(
    () => (employeeId ? tickets.filter(t => t.employee_id === employeeId) : undefined),
    [tickets, employeeId]
  );

  return (
    <>
      <SupportDesk
        tickets={accessible}
        ownTickets={ownTickets}
        isLoading={isLoading || loadingDepartments}
        refetch={refetch}
        updateTicketStatus={updateTicketStatus}
        departments={ownDepartments}
        // No painel antigo do admin a página não dá altura ao desk.
        className={role === 'employee' ? undefined : 'h-[calc(100dvh-13rem)] flex-none'}
        renderHeader={summary => (
          <>
            <AdminPageHeader
              title="Suporte"
              description={summary}
              actions={
                workspace && (
                  <button
                    type="button"
                    onClick={() => setIsNewOpen(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-rz-primary px-4 text-sm font-semibold text-white hover:bg-rz-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rz-primary"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" /> Novo pedido
                  </button>
                )
              }
            />
            <CompanyScopeNotice />
          </>
        )}
      />
      {workspace && (
        <NewTicketDialog
          open={isNewOpen}
          onOpenChange={setIsNewOpen}
          onCreated={id => {
            void refetch();
            setParams(
              prev => {
                const next = new URLSearchParams(prev);
                next.set('t', id);
                return next;
              },
              { replace: true }
            );
          }}
        />
      )}
    </>
  );
};

export default SupportTicketsPage;
