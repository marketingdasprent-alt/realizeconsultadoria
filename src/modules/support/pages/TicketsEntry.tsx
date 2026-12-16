import React from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { ROUTES } from '@/lib/constants';
import { useAdminAccess } from '@/modules/workspace/hooks/useIsAdmin';
import SupportPage from './SupportPage';

/** Endereços que abrem a página pessoal de propósito (um ticket, «Novo pedido», «Os meus pedidos»). */
const OWN_PAGE_PARAMS = ['t', 'novo', 'meus'];

/**
 * Entrada «Tickets» do menu. Quem trata tickets cai direto no Suporte, que já tem a fila «Meus»,
 * sem um separador «Os meus tickets» ao lado; os pedidos que essa pessoa abriu continuam a um
 * clique («Os meus pedidos», ?meus=1). Quem não trata tickets vê a página dos seus pedidos.
 */
const TicketsEntry: React.FC = () => {
  const [params] = useSearchParams();
  const location = useLocation();
  // A página pessoal fica quando o endereço a pede (?t, ?novo, ?meus) ou quando foi ela própria a
  // navegar (marca no estado). Um clique em «Tickets» no menu não tem nenhum dos dois e volta ao Suporte.
  const opensOwnPage =
    OWN_PAGE_PARAMS.some(name => params.has(name)) ||
    (location.state as { ownPage?: boolean } | null)?.ownPage === true;
  const { isAdmin, isLoading: loadingAccess } = useAdminAccess();
  const { canView, isLoading: loadingPermissions } = useAdminPermissions();

  if (loadingAccess || (isAdmin && loadingPermissions)) {
    return (
      <div role="status" aria-label="A carregar" className="flex justify-center pt-24">
        <Loader2 className="h-6 w-6 animate-spin text-rz-primary" aria-hidden="true" />
      </div>
    );
  }
  const handlesTickets = isAdmin && canView('support');
  if (handlesTickets && !opensOwnPage) {
    return <Navigate to={ROUTES.ADMIN.SUPPORT} replace />;
  }
  if (!handlesTickets) return <SupportPage />;
  // Quem trata tickets e abriu os seus pedidos: sem separadores, precisa de um caminho de volta
  return (
    <div className="flex h-full flex-col">
      <Link
        to={ROUTES.ADMIN.SUPPORT}
        className="inline-flex h-10 shrink-0 items-center gap-2 px-4 text-sm font-semibold text-rz-muted hover:text-rz-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-rz-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar ao Suporte
      </Link>
      <div className="min-h-0 flex-1">
        <SupportPage />
      </div>
    </div>
  );
};

export default TicketsEntry;
