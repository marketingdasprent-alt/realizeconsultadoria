import React from 'react';
import { Loader2 } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { DepartmentDesk } from '@/modules/support/components/DepartmentDesk';
import { useDeskTickets, useSupportDesk } from '@/modules/support/hooks/useSupportDesk';

/**
 * Tickets no painel de administração (contas só de admin, sem ficha de colaborador). A regra é a
 * mesma do Workspace: responde quem é membro do departamento, não quem é administrador.
 */
const SupportTicketsPage: React.FC = () => {
  const { departments, isAgent, isLoading } = useSupportDesk();
  const queue = useDeskTickets(isAgent);

  if (isLoading) return <Loader2 className="mx-auto mt-16 h-7 w-7 animate-spin text-rz-primary" />;
  if (!isAgent)
    return (
      <AdminPageHeader
        title="Tickets"
        description="Não faz parte de nenhum departamento de suporte. Adicione-se como membro em Configurações para ver e responder aos tickets desse departamento."
      />
    );
  return (
    // O painel de administração não dá altura à página.
    <DepartmentDesk
      departments={departments}
      queue={queue}
      className="h-[calc(100dvh-13rem)] flex-none"
    />
  );
};

export default SupportTicketsPage;
