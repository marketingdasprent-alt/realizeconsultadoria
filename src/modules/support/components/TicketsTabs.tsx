import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/lib/constants';
import { useTicketUnread } from '../hooks/useTicketNotices';
import { UnreadPill } from './UnreadPill';

interface TicketsTabsProps {
  active: 'desk' | 'own';
}

const TABS = [
  { key: 'desk', label: 'Para responder', to: ROUTES.EMPLOYEE.TICKETS },
  { key: 'own', label: 'Os meus pedidos', to: `${ROUTES.EMPLOYEE.TICKETS}?meus=1` },
] as const;

/** Quem é de um departamento responde a tickets e também abre os seus: um separador para cada. */
export const TicketsTabs: React.FC<TicketsTabsProps> = ({ active }) => {
  const { deskTotal, ownTotal } = useTicketUnread();
  return (
    <nav
      aria-label="Tickets"
      className={cn('flex shrink-0 gap-1.5 px-4 pt-4 md:px-8', active === 'own' && 'pb-4')}
    >
      {TABS.map(tab => (
        <Link
          key={tab.key}
          to={tab.to}
          aria-current={tab.key === active ? 'page' : undefined}
          className={cn(
            'h-9 shrink-0 rounded-full px-4 text-[13px] font-bold leading-9',
            tab.key === active
              ? 'bg-rz-ink text-white'
              : 'bg-white text-rz-muted ring-1 ring-rz-line hover:text-rz-ink'
          )}
        >
          {tab.label}
          <UnreadPill count={tab.key === 'desk' ? deskTotal : ownTotal} className="-mr-1.5 ml-2" />
        </Link>
      ))}
    </nav>
  );
};
