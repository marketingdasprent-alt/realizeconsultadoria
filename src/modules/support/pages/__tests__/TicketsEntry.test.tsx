import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TicketsEntry from '../TicketsEntry';

const state = vi.hoisted(() => ({
  isAdmin: true,
  accessLoading: false,
  permissionsLoading: false,
  modules: new Set<string>(['support']),
}));
vi.mock('@/modules/workspace/hooks/useIsAdmin', () => ({
  useAdminAccess: () => ({ isAdmin: state.isAdmin, isLoading: state.accessLoading }),
}));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    canView: (module: string) => state.modules.has(module),
    isLoading: state.permissionsLoading,
  }),
}));
vi.mock('../SupportPage', async () => {
  const { useEffect } = await import('react');
  const { useSearchParams } = await import('react-router-dom');
  return {
    // Como a real: abre o que o endereço pede e apaga ?novo= / ?t= do endereço
    default: function SupportPageDouble() {
      const [params, setParams] = useSearchParams();
      useEffect(() => {
        if (params.has('novo') || params.has('t')) {
          setParams({}, { replace: true, state: { ownPage: true } });
        }
      }, [params, setParams]);
      return <div>Os meus pedidos (página pessoal)</div>;
    },
  };
});

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Link to="/colaborador/tickets">Tickets (menu)</Link>
      <Routes>
        <Route path="/colaborador/tickets" element={<TicketsEntry />} />
        <Route path="/admin/suporte" element={<div>Suporte (fila)</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('TicketsEntry (entrada «Tickets» do menu)', () => {
  beforeEach(() => {
    state.isAdmin = true;
    state.accessLoading = false;
    state.permissionsLoading = false;
    state.modules = new Set(['support']);
  });

  it('quem trata tickets cai direto no Suporte, que já tem a fila «Meus»', () => {
    renderAt('/colaborador/tickets');
    expect(screen.getByText('Suporte (fila)')).toBeInTheDocument();
  });

  it.each(['?meus=1', '?t=abc', '?novo=1'])(
    'com %s abre a página dos pedidos da própria pessoa',
    search => {
      renderAt(`/colaborador/tickets${search}`);
      expect(screen.getByText('Os meus pedidos (página pessoal)')).toBeInTheDocument();
    }
  );

  it.each(['?novo=1', '?t=abc'])(
    'com %s não atira para o Suporte quando a página pessoal limpa o endereço',
    async search => {
      renderAt(`/colaborador/tickets${search}`);
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(screen.getByText('Os meus pedidos (página pessoal)')).toBeInTheDocument();
      expect(screen.queryByText('Suporte (fila)')).not.toBeInTheDocument();
    }
  );

  it.each(['?meus=1', '?novo=1'])(
    'com %s, clicar em «Tickets» no menu volta ao Suporte',
    async search => {
      renderAt(`/colaborador/tickets${search}`);
      await new Promise(resolve => setTimeout(resolve, 20));
      fireEvent.click(screen.getByText('Tickets (menu)'));
      expect(await screen.findByText('Suporte (fila)')).toBeInTheDocument();
    }
  );

  it('quem trata tickets e abriu os seus pedidos tem um caminho de volta ao Suporte', () => {
    renderAt('/colaborador/tickets?meus=1');
    expect(screen.getByRole('link', { name: 'Voltar ao Suporte' })).toHaveAttribute(
      'href',
      '/admin/suporte'
    );
  });

  it('o colaborador normal vê a página dos seus pedidos', () => {
    state.isAdmin = false;
    state.modules = new Set();
    renderAt('/colaborador/tickets');
    expect(screen.getByText('Os meus pedidos (página pessoal)')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Voltar ao Suporte' })).not.toBeInTheDocument();
  });

  it('o admin sem o módulo Suporte vê a página dos seus pedidos', () => {
    state.modules = new Set(['calendar']);
    renderAt('/colaborador/tickets');
    expect(screen.getByText('Os meus pedidos (página pessoal)')).toBeInTheDocument();
  });

  it('não pisca a página errada enquanto as permissões carregam', () => {
    state.permissionsLoading = true;
    renderAt('/colaborador/tickets');
    expect(screen.queryByText('Os meus pedidos (página pessoal)')).not.toBeInTheDocument();
    expect(screen.queryByText('Suporte (fila)')).not.toBeInTheDocument();
  });
});
