import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';
import { ticketActivity } from '../../../lib/supportTickets';
import { SupportTicketList } from '../SupportTicketList';

vi.mock('@/modules/workspace/components/UserAvatar', () => ({ UserAvatar: () => null }));

const TICKET = {
  id: 't1',
  subject: 'Outro',
  message: 'Não abre',
  priority: 'high',
  status: 'open',
  created_at: '2026-10-10T09:00:00',
  updated_at: '2026-10-10T09:00:00',
  admin_notes: null,
  department_id: 'd1',
  system_id: 's1',
  employees: { name: 'Carla Reis', email: 'carla@exemplo.pt' },
  companies: { name: 'Empresa A' },
  assignee_user_id: null,
} as SupportTicket;

const show = (system: string | null) =>
  render(
    <SupportTicketList
      tickets={[TICKET]}
      activityOf={ticket => ticketActivity(ticket, [])}
      selectedId={null}
      onSelect={vi.fn()}
      departmentName={() => 'Tecnologia'}
      systemName={() => system}
      systemTint={() => 'bg-[#2f74cc]'}
      people={{ nameOf: () => null, photoOf: () => null }}
      myIds={[]}
      unread={new Map()}
    />
  );

describe('SupportTicketList', () => {
  it('o sistema vem antes do assunto e nada do que havia desaparece', () => {
    show('WeGest');
    expect(screen.getByRole('button').textContent).toMatch(/WeGest.*Outro.*Não abre/);
    for (const text of ['Carla Reis', 'Alta', 'Empresa A', 'Tecnologia'])
      expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('um ticket sem sistema não mostra etiqueta', () => {
    show(null);
    expect(screen.queryByTitle(/^Sistema:/)).not.toBeInTheDocument();
  });
});
