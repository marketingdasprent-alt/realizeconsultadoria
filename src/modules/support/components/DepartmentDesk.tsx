import React from 'react';
import { SupportDesk } from '@/modules/admin/components/support/SupportDesk';
import { ModuleIcon } from '@/modules/workspace/components/ModuleIcon';
import { getModule } from '@/modules/workspace/lib/navigation';
import type { useDeskTickets } from '../hooks/useSupportDesk';

interface DepartmentDeskProps {
  departments: { id: string; name: string }[];
  queue: ReturnType<typeof useDeskTickets>;
  className?: string;
}

/** Os tickets dos departamentos de que a pessoa faz parte, para responder. */
export const DepartmentDesk: React.FC<DepartmentDeskProps> = ({
  departments,
  queue,
  className,
}) => (
  <SupportDesk
    tickets={queue.tickets}
    isLoading={queue.isLoading}
    isError={queue.isError}
    refetch={queue.refetch}
    updateTicketStatus={queue.updateTicketStatus}
    departments={departments}
    className={className}
    renderHeader={summary => (
      <header className="flex items-center gap-3">
        <ModuleIcon module={getModule('tickets')} size="md" />
        <div className="min-w-0">
          <h1 className="text-[22px] font-extrabold leading-tight">
            Tickets de {departments.map(d => d.name).join(', ')}
          </h1>
          <p className="text-[13px] text-rz-muted">{summary}</p>
        </div>
      </header>
    )}
  />
);
