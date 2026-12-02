import React from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import ColleagueProfilePage from '@/modules/social/pages/ColleagueProfilePage';
import { useDirectory } from '@/modules/social/hooks/useDirectory';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { workspaceEmployeeRoutes } from '../../hooks/useEmployeeRoutes';
import { usePersonRecords } from '../../hooks/usePersonRecords';

/**
 * `/colaborador/pessoas/:userId` para um administrador com o módulo Colaboradores: abre a ficha da
 * pessoa (perfil de colega com os separadores) se essa ficha foi lida e se pode vê-la. Se não
 * (administrador só por grupo, pessoa fora do alcance, o próprio), fica o perfil de colega de sempre.
 */
const AdminColleagueRedirect: React.FC = () => {
  const { userId = '' } = useParams();
  const { search, hash } = useLocation();
  const { user } = useWorkspace();
  const permissions = useAdminPermissions();
  const { byId, isLoading } = useDirectory();
  const canManage = !permissions.isLoading && permissions.canView('employees');
  const records = usePersonRecords(userId, canManage && userId !== user.userId);

  if (
    permissions.isLoading ||
    isLoading ||
    (canManage && userId !== user.userId && records.isPending && !records.isError)
  ) {
    return (
      <Loader2
        role="status"
        aria-label="A carregar"
        className="mx-auto mt-16 h-7 w-7 animate-spin text-rz-primary"
      />
    );
  }
  // A ficha da pessoa tem de estar entre as que a base deixou ler (uma conta pode ter várias:
  // a do chat, se a houver) e só quem pode vê-la (alcance de equipa incluído) é levado a ela
  const rows = records.data ?? [];
  const target = rows.find(row => row.id === byId.get(userId)?.employeeId) ?? rows[0];
  if (
    !canManage ||
    !target ||
    userId === user.userId ||
    !permissions.canViewTopicFor('employees', 'view', target.id)
  ) {
    return <ColleagueProfilePage />;
  }
  return <Navigate to={`${workspaceEmployeeRoutes.record(target.id)}${search}${hash}`} replace />;
};

export default AdminColleagueRedirect;
