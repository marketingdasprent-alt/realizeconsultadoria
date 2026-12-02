import React, { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { useAdminAccess } from '@/modules/workspace/hooks/useIsAdmin';
import { ColleaguesDirectory } from '../components/ColleaguesDirectory';

// O Diretório de administração (inativos, sem conta, várias empresas, criar e eliminar) carrega-se
// à parte: o colaborador normal nunca o descarrega nem faz os pedidos dele.
const AdminPeopleDirectory = lazy(
  () => import('@/modules/admin/components/people/AdminPeopleDirectory')
);

/**
 * Colaboradores. Quem é administrador (e tem o módulo Colaboradores) vê o Diretório de
 * administração; todos os outros veem o Diretório de colegas, como sempre.
 */
const PeoplePage: React.FC = () => {
  const { isAdmin } = useAdminAccess();
  if (!isAdmin) return <ColleaguesDirectory />;
  return (
    <Suspense fallback={<Loader2 className="mx-auto mt-16 h-7 w-7 animate-spin text-rz-primary" />}>
      <AdminPeopleDirectory />
    </Suspense>
  );
};

export default PeoplePage;
