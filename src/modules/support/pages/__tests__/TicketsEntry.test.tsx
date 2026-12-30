import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TicketsRedirect } from '../../components/TicketsRedirect';
import TicketsEntry from '../TicketsEntry';

const state = vi.hoisted(() => ({
  departments: [] as { id: string; name: string }[],
  loading: false,
  tickets: [] as { id: string }[],
  refetch: vi.fn(),
}));
vi.mock('../../hooks/useSupportDesk', () => ({
  useSupportDesk: () => ({
    departments: state.departments,
    isAgent: state.departments.length > 0,
    isLoading: state.loading,
  }),
  useDeskTickets: () => ({
    tickets: state.tickets,
    isLoading: false,
    isError: false,
    refetch: state.refetch,
    updateTicketStatus: vi.fn(),
  }),
}));
vi.mock('../../hooks/useTicketNotices', () => ({
  useTicketUnread: () => ({ desk: new Map(), own: new Map(), deskTotal: 0, ownTotal: 0 }),
}));
vi.mock('@/components/admin/PrintPreviewHost', () => ({ PrintPreviewHost: () => null }));
vi.mock('../../components/DepartmentDesk', () => ({
  DepartmentDesk: () => <div>Tickets do departamento</div>,
}));
vi.mock('../SupportPage', async () => {
  const { useEffect } = await import('react');
  const { useSearchParams } = await import('react-router-dom');
  return {
    // Como a real: abre o formulário que o endereço pede e apaga ?novo=
    default: function SupportPageDouble() {
      const [params, setParams] = useSearchParams();
      useEffect(() => {
        if (!params.has('novo')) return;
        setParams(
          previous => {
            const next = new URLSearchParams(previous);
            next.delete('novo');
            return next;
          },
          { replace: true }
        );
      }, [params, setParams]);
      return <div>Os pedidos que abri</div>;
    },
  };
});

const Where = () => {
  const { pathname, search } = useLocation();
  return <output>{`${pathname}${search}`}</output>;
};
const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Link to="/colaborador/tickets">Tickets (menu)</Link>
      <Where />
      <Routes>
        <Route path="/colaborador/tickets" element={<TicketsEntry />} />
        <Route path="/colaborador/suporte-equipa" element={<TicketsRedirect />} />
      </Routes>
    </MemoryRouter>
  );
const DESK = 'Tickets do departamento';
const OWN = 'Os pedidos que abri';

describe('TicketsEntry (a única entrada dos tickets)', () => {
  beforeEach(() => {
    state.departments = [{ id: 'd1', name: 'TI' }];
    state.loading = false;
    state.tickets = [{ id: 'abc' }];
    state.refetch = vi.fn().mockImplementation(async () => ({ data: state.tickets }));
  });

  it('quem é membro de um departamento abre nos tickets para responder', () => {
    renderAt('/colaborador/tickets');
    expect(screen.getByText(DESK)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Para responder' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('os pedidos que abriu ficam no separador ao lado, e volta-se com um clique', () => {
    renderAt('/colaborador/tickets');
    fireEvent.click(screen.getByRole('link', { name: 'Os meus pedidos' }));
    expect(screen.getByText(OWN)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Tickets (menu)'));
    expect(screen.getByText(DESK)).toBeInTheDocument();
  });

  it('quem não é de nenhum departamento vê só os seus pedidos, sem separadores', () => {
    state.departments = [];
    renderAt('/colaborador/tickets?t=abc');
    expect(screen.getByText(OWN)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Para responder' })).not.toBeInTheDocument();
  });

  it('?novo=1 abre o formulário nos pedidos próprios e fica lá', async () => {
    renderAt('/colaborador/tickets?novo=1');
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('/colaborador/tickets?meus=1')
    );
    expect(screen.getByText(OWN)).toBeInTheDocument();
  });

  it('o aviso de um ticket do departamento abre para responder', () => {
    renderAt('/colaborador/tickets?t=abc');
    expect(screen.getByText(DESK)).toBeInTheDocument();
    expect(state.refetch).not.toHaveBeenCalled();
  });

  it('o aviso de um pedido meu (nunca está na fila) abre nos meus pedidos', async () => {
    renderAt('/colaborador/tickets?t=meu');
    expect(await screen.findByText(OWN)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('/colaborador/tickets?t=meu&meus=1');
    expect(state.refetch).toHaveBeenCalledTimes(1);
  });

  it('um ticket acabado de chegar, que ainda não estava na fila, não vai para os meus pedidos', async () => {
    state.refetch = vi.fn().mockImplementation(async () => {
      state.tickets = [{ id: 'abc' }, { id: 'novo-ticket' }];
      return { data: state.tickets };
    });
    renderAt('/colaborador/tickets?t=novo-ticket');
    expect(await screen.findByText(DESK)).toBeInTheDocument();
  });

  it('se a fila não carregou fica na fila (que mostra o erro)', async () => {
    state.refetch = vi.fn().mockResolvedValue({ data: undefined, isError: true });
    renderAt('/colaborador/tickets?t=xyz');
    expect(await screen.findByText(DESK)).toBeInTheDocument();
  });

  it('o endereço antigo «Suporte» leva ao mesmo ticket em Tickets', () => {
    renderAt('/colaborador/suporte-equipa?t=abc');
    expect(screen.getByText(DESK)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('/colaborador/tickets?t=abc');
  });

  it('não pisca a página errada enquanto não sabe os departamentos', () => {
    state.loading = true;
    renderAt('/colaborador/tickets');
    expect(screen.queryByText(DESK)).not.toBeInTheDocument();
    expect(screen.queryByText(OWN)).not.toBeInTheDocument();
  });
});
