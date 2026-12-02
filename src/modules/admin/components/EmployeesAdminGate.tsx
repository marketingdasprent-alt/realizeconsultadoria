import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useAdminAccess } from '@/modules/workspace/hooks/useIsAdmin';
import { workspaceEmployeeRoutes } from '../hooks/useEmployeeRoutes';

interface EmployeesAdminGateProps {
  /** Só quem pode criar colaboradores (a página «Novo colaborador»). */
  requireCreate?: boolean;
}

/**
 * Páginas de gestão de colaboradores dentro do Workspace: só para administradores com acesso ao
 * módulo Colaboradores (e, na criação, à funcionalidade «Criar»). Os outros voltam ao Diretório.
 * O servidor volta a verificar tudo (RLS): isto só decide o que se mostra.
 */
export const EmployeesAdminGate: React.FC<EmployeesAdminGateProps> = ({ requireCreate }) => {
  const access = useAdminAccess();
  const permissions = useAdminPermissions();

  if (access.isLoading || (access.isAdmin && permissions.isLoading)) {
    return (
      <div
        role="status"
        aria-label="A carregar"
        className="flex h-full min-h-[240px] items-center justify-center"
      >
        <Loader2 className="h-6 w-6 animate-spin text-rz-primary" />
      </div>
    );
  }

  const allowed =
    access.isAdmin &&
    permissions.canView('employees') &&
    (!requireCreate || permissions.canExecuteTopic('employees', 'create'));
  return allowed ? <Outlet /> : <Navigate to={workspaceEmployeeRoutes.list} replace />;
};
