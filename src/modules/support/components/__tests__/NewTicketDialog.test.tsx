import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NewTicketDialog } from '../NewTicketDialog';

const create = vi.fn(async () => 'ticket-1');

vi.mock('../../hooks/useMyTickets', () => ({
  useNewTicket: () => ({
    departments: [
      { id: 'it', name: 'Tecnologia da Informação' },
      { id: 'rh', name: 'Recursos Humanos' },
    ],
    subjects: [
      { id: 's1', label: 'Erro na aplicação', default_priority: 'medium', department_id: 'it' },
      { id: 's2', label: 'Férias', default_priority: 'medium', department_id: 'rh' },
    ],
    isLoading: false,
    create,
  }),
}));

vi.mock('../../hooks/useSupportSystems', () => ({
  useSupportSystems: () => ({
    isLoading: false,
    activeOf: (departmentId: string) =>
      departmentId === 'it'
        ? [
            { id: 'wegest', name: 'WeGest', department_id: 'it', is_active: true, sort_order: 1 },
            { id: 'useauto', name: 'UseAuto', department_id: 'it', is_active: true, sort_order: 2 },
          ]
        : [],
  }),
}));

vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ mailOnly: false }),
}));

const send = () => screen.getByRole('button', { name: /Enviar pedido/ });

const fillIn = (team: string, subject: string) => {
  fireEvent.click(screen.getByRole('button', { name: team }));
  fireEvent.click(screen.getByRole('button', { name: subject }));
  fireEvent.change(screen.getByPlaceholderText('Conte-nos o que precisa…'), {
    target: { value: 'Não aparecem todos os colaboradores' },
  });
};

describe('NewTicketDialog — sistema', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('numa equipa com sistemas, só deixa enviar depois de escolher o sistema', async () => {
    render(<NewTicketDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />);
    fillIn('Tecnologia da Informação', 'Erro na aplicação');
    expect(send()).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'WeGest' }));
    // Carregar outra vez na escolhida não a tira (é obrigatória).
    fireEvent.click(screen.getByRole('button', { name: 'WeGest' }));
    expect(screen.getByRole('button', { name: 'WeGest' })).toHaveAttribute('aria-pressed', 'true');
    expect(send()).toBeEnabled();

    fireEvent.click(send());
    await waitFor(
      () => expect(create).toHaveBeenCalledWith(expect.objectContaining({ systemId: 'wegest' })),
      { timeout: 3000 }
    );
  });

  it('numa equipa sem sistemas, envia sem sistema', () => {
    render(<NewTicketDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />);
    fillIn('Recursos Humanos', 'Férias');
    expect(screen.queryByRole('group', { name: 'Sistema' })).not.toBeInTheDocument();
    expect(send()).toBeEnabled();
  });

  it('mudar de equipa limpa o sistema escolhido', () => {
    render(<NewTicketDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />);
    fillIn('Tecnologia da Informação', 'Erro na aplicação');
    fireEvent.click(screen.getByRole('button', { name: 'UseAuto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Recursos Humanos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tecnologia da Informação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Erro na aplicação' }));
    expect(screen.getByRole('button', { name: 'UseAuto' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(send()).toBeDisabled();
  });
});
