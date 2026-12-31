import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SupportTicket } from '@/modules/support/lib/supportTicket';
import { SupportTicketDetail } from '../SupportTicketDetail';

vi.mock('../../../hooks/useSupportConversation', () => ({
  useTicketDetail: () => ({ replies: [], attachments: [], events: [], isLoading: false }),
}));
vi.mock('@/modules/support/hooks/useSupportPeople', () => ({
  useSupportPeople: () => ({ nameOf: () => null, photoOf: () => null }),
}));
vi.mock('../TicketConversation', () => ({ TicketConversation: () => null }));
vi.mock('../TicketInternalNote', () => ({ TicketInternalNote: () => null }));
vi.mock('../TicketAssigneeMenu', () => ({
  TicketAssigneeMenu: ({ children }: { children: React.ReactNode }) => children,
}));

const ticket = (over: Partial<SupportTicket> = {}) =>
  ({
    id: 't1',
    subject: 'Outro',
    message: 'Olá',
    priority: 'medium',
    status: 'open',
    created_at: '2026-10-10T09:00:00',
    updated_at: '2026-10-10T09:00:00',
    admin_notes: null,
    department_id: 'd1',
    system_id: 's1',
    employees: { name: 'Carla Reis', email: 'carla@exemplo.pt' },
    companies: { name: 'Empresa A' },
    assignee_user_id: null,
    ...over,
  }) as SupportTicket;

const open = (over: Partial<SupportTicket> = {}, systemName: string | null = 'WeGest') =>
  render(
    <SupportTicketDetail
      ticket={ticket(over)}
      departmentName="Tecnologia"
      systemName={systemName}
      systemTint="bg-[#2f74cc]"
      onBack={vi.fn()}
      onStatus={vi.fn()}
      onReply={vi.fn()}
      onPrint={vi.fn()}
      onAssign={vi.fn()}
      meId={null}
      myIds={[]}
      busy={false}
    />
  );

describe('SupportTicketDetail: cabeçalho', () => {
  it('mostra logo o sistema e quem pediu; o resto está todo em «Detalhes»', () => {
    open();
    expect(screen.getByText('WeGest')).toBeInTheDocument();
    expect(screen.getByText('Carla Reis')).toBeInTheDocument();
    expect(screen.queryByText('carla@exemplo.pt')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Detalhes' }));
    const details = screen.getByRole('dialog', { name: 'Detalhes do ticket' });
    for (const text of [
      'carla@exemplo.pt',
      'Empresa A',
      'Tecnologia',
      'WeGest',
      '10 out 2026 às 09:00',
      'Média',
    ])
      expect(details).toHaveTextContent(text);
  });

  it('continuam à vista: estado, imprimir, atribuir e de quem se espera', () => {
    open();
    expect(screen.getByRole('button', { name: /^Estado:/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimir' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Atribuir' })).toBeInTheDocument();
    expect(screen.getByText('À espera de resposta')).toBeInTheDocument();
  });

  it('um ticket urgente diz-se sem abrir os detalhes', () => {
    open({ priority: 'urgent' });
    expect(screen.getByText('Urgente')).toBeInTheDocument();
  });

  it('num ticket resolvido a urgência já não se destaca', () => {
    open({ priority: 'urgent', status: 'resolved' });
    expect(screen.queryByText('Urgente')).not.toBeInTheDocument();
  });

  it('cliente sem ficha, empresa ou sistema: usa o email do pedido e salta o que falta', () => {
    open(
      { employees: null, companies: null, requester_name: 'Zé', requester_email: 'ze@exemplo.pt' },
      null
    );
    fireEvent.click(screen.getByRole('button', { name: 'Detalhes' }));
    const details = screen.getByRole('dialog', { name: 'Detalhes do ticket' });
    expect(details).toHaveTextContent('ze@exemplo.pt');
    expect(details).not.toHaveTextContent('Empresa');
    expect(details).not.toHaveTextContent('Sistema');
  });
});
