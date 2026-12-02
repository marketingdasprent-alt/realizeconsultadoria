import React from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import ColleagueProfilePage from '@/modules/social/pages/ColleagueProfilePage';
import { useDirectory } from '@/modules/social/hooks/useDirectory';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { workspaceEmployeeRoutes } from '../../hooks/useEmployeeRoutes';

/**
 * `/colaborador/pessoas/:userId` para um administrador com o módulo Colaboradores: abre a ficha da
 * pessoa (perfil de colega com os separadores). Se a pessoa não está no diretório (ou é o próprio),
 * fica o perfil de colega de sempre.
 */
const AdminColleagueRedirect: React.FC = () => {
  const { userId = '' } = useParams();
  const { search, hash } = useLocation();
  const { user } = useWorkspace();
  const permissions = useAdminPermissions();
  const { byId, isLoading } = useDirectory();

  if (permissions.isLoading || isLoading) {
    return (
      <Loader2
        role="status"
        aria-label="A carregar"
        className="mx-auto mt-16 h-7 w-7 animate-spin text-rz-primary"
      />
    );
  }
  const person = byId.get(userId);
  // Só quem pode ver essa ficha (alcance de equipa incluído) é levado a ela
  if (
    !person ||
    userId === user.userId ||
    !permissions.canViewTopicFor('employees', 'view', person.employeeId)
  ) {
    return <ColleagueProfilePage />;
  }
  return (
    <Navigate to={`${workspaceEmployeeRoutes.record(person.employeeId)}${search}${hash}`} replace />
  );
};

export default AdminColleagueRedirect;
