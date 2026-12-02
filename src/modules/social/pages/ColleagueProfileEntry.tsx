import React, { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { useAdminAccess } from '@/modules/workspace/hooks/useIsAdmin';
import ColleagueProfilePage from './ColleagueProfilePage';

// Só para administradores: o colaborador normal não descarrega nem faz pedidos de administração.
const AdminColleagueRedirect = lazy(
  () => import('@/modules/admin/components/people/AdminColleagueRedirect')
);

/**
 * `/colaborador/pessoas/:userId`: o perfil de colega, como sempre. Um administrador é levado à
 * ficha da pessoa (com os separadores de gestão), se tiver o módulo Colaboradores.
 */
const ColleagueProfileEntry: React.FC = () => {
  const { isAdmin } = useAdminAccess();
  if (!isAdmin) return <ColleagueProfilePage />;
  return (
    <Suspense fallback={<Loader2 className="mx-auto mt-16 h-7 w-7 animate-spin text-rz-primary" />}>
      <AdminColleagueRedirect />
    </Suspense>
  );
};

export default ColleagueProfileEntry;
