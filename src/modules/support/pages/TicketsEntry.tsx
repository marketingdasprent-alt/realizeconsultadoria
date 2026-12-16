import React, { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { PrintPreviewHost } from '@/components/admin/PrintPreviewHost';
import { WorkspacePage } from '@/modules/workspace/components/WorkspacePage';
import { DepartmentDesk } from '../components/DepartmentDesk';
import { TicketsTabs } from '../components/TicketsTabs';
import { useDeskTickets, useSupportDesk } from '../hooks/useSupportDesk';
import SupportPage from './SupportPage';

const Loading: React.FC = () => (
  <div role="status" aria-label="A carregar" className="flex justify-center pt-24">
    <Loader2 className="h-6 w-6 animate-spin text-rz-primary" aria-hidden="true" />
  </div>
);

/**
 * Tickets: uma só entrada no menu. Quem é membro de um departamento responde aqui aos tickets dele
 * (ser administrador não conta) e tem os pedidos que abriu no separador «Os meus pedidos»
 * (?meus=1). Quem não é de nenhum departamento vê só os seus pedidos.
 */
const TicketsEntry: React.FC = () => {
  const [params] = useSearchParams();
  const { departments, isAgent, isLoading } = useSupportDesk();
  const queue = useDeskTickets(isAgent);
  const { refetch } = queue;

  const ticketId = params.get('t');
  const wantsOwn = params.has('meus');
  // Um aviso pode trazer um ticket que a fila em memória ainda não tem, ou um pedido da própria
  // pessoa (nunca está na fila): vai buscar a fila uma vez antes de decidir.
  const isMissing =
    isAgent &&
    !wantsOwn &&
    !!ticketId &&
    !queue.isLoading &&
    !queue.tickets.some(ticket => ticket.id === ticketId);
  const [checked, setChecked] = useState<{ id: string; found: boolean } | null>(null);
  useEffect(() => {
    if (!isMissing || !ticketId || checked?.id === ticketId) return;
    let isCurrent = true;
    void refetch().then(({ data, isError }) => {
      // Sem rede não se sabe de quem é o ticket: fica na fila, que mostra o erro.
      if (isCurrent)
        setChecked({ id: ticketId, found: isError || !!data?.some(t => t.id === ticketId) });
    });
    return () => {
      isCurrent = false;
    };
  }, [isMissing, ticketId, checked, refetch]);

  if (isLoading) return <Loading />;
  if (!isAgent) return <SupportPage />;

  // «Novo pedido» e os pedidos próprios abrem no separador deles, com o resto do endereço igual.
  if (
    !wantsOwn &&
    (params.has('novo') || (isMissing && checked?.id === ticketId && !checked.found))
  ) {
    const next = new URLSearchParams(params);
    next.set('meus', '1');
    return <Navigate to={{ search: `?${next}` }} replace />;
  }
  if (isMissing && checked?.id !== ticketId) return <Loading />;

  return (
    <div className="flex h-full flex-col">
      <TicketsTabs active={wantsOwn ? 'own' : 'desk'} />
      <div className="min-h-0 flex-1">
        {wantsOwn ? (
          <SupportPage />
        ) : (
          <WorkspacePage width="full" fill>
            <DepartmentDesk departments={departments} queue={queue} />
            <PrintPreviewHost />
          </WorkspacePage>
        )}
      </div>
    </div>
  );
};

export default TicketsEntry;
