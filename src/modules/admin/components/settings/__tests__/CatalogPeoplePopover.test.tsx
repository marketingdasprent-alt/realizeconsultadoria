import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// «N pessoas» de uma função ou departamento abre a lista (pedido do Thiago, mensagem 2590).
const h = vi.hoisted(() => ({
  rows: [] as { id: string; name: string; is_active: boolean }[],
  fail: 0,
  calls: [] as string[],
  extraOf: null as null | string,
  extraRows: [] as { employees: { id: string; name: string; is_active: boolean } | null }[],
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: (col: string, val: string) => {
          if (table === 'employees') h.calls.push(`${table}.${col}=${val}`);
          return q;
        },
        order: async () => {
          if (h.fail > 0) {
            h.fail -= 1;
            return { data: null, error: { message: 'rede' } };
          }
          return { data: h.rows, error: null };
        },
        // Funções adicionais (alterações por gravar do Krusty): sem função adicional nestes casos.
        maybeSingle: async () => ({
          data: h.extraOf ? { id: h.extraOf } : null,
          error: null,
        }),
        then: (resolve: (v: unknown) => void) =>
          resolve({ data: table === 'employee_extra_positions' ? h.extraRows : [], error: null }),
      };
      return q;
    },
  },
}));

import { CatalogPeoplePopover } from '../CatalogPeoplePopover';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const Ficha = () => <p>Ficha {useParams().id}</p>;

const renderIt = (kind: 'job_positions' | 'departments' = 'job_positions', count = 2) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/admin/configuracoes']}>
        <Routes>
          <Route
            path="/admin/configuracoes"
            element={<CatalogPeoplePopover kind={kind} name="Diretor TVDE" count={count} />}
          />
          <Route path="/admin/colaboradores/:id" element={<Ficha />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

beforeEach(() => {
  h.calls = [];
  h.fail = 0;
  h.extraOf = null;
  h.extraRows = [];
  h.rows = [
    { id: 'e1', name: 'Inês Ricardo', is_active: true },
    { id: 'e2', name: 'Luiz Rezende', is_active: false },
  ];
});

describe('CatalogPeoplePopover', () => {
  it('mostra o número como botão e só carrega ao abrir', async () => {
    renderIt();
    const button = screen.getByRole('button', { name: 'Ver as 2 pessoas de Diretor TVDE' });
    expect(button).toHaveTextContent('2 pessoas');
    expect(h.calls).toEqual([]);
    await userEvent.click(button);
    expect(await screen.findByText('Inês Ricardo')).toBeInTheDocument();
    expect(h.calls).toEqual(['employees.position=Diretor TVDE']);
  });

  it('nos departamentos procura pelo departamento; singular com 1 pessoa', async () => {
    renderIt('departments', 1);
    await userEvent.click(screen.getByRole('button', { name: 'Ver as 1 pessoa de Diretor TVDE' }));
    await screen.findByText('Inês Ricardo');
    expect(h.calls).toEqual(['employees.department=Diretor TVDE']);
  });

  it('marca as inativas', async () => {
    renderIt();
    await userEvent.click(screen.getByRole('button', { name: /Ver as 2 pessoas/ }));
    const luiz = await screen.findByRole('link', { name: /Luiz Rezende/ });
    expect(luiz).toHaveTextContent('inativo');
    expect(screen.getByRole('link', { name: /Inês Ricardo/ })).not.toHaveTextContent('inativo');
  });

  it('cada nome abre a ficha e fecha a lista', async () => {
    renderIt();
    await userEvent.click(screen.getByRole('button', { name: /Ver as 2 pessoas/ }));
    await userEvent.click(await screen.findByRole('link', { name: /Inês Ricardo/ }));
    expect(await screen.findByText('Ficha e1')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Luiz Rezende/ })).toBeNull();
  });

  it('nas funções junta quem a tem como adicional, marcado «adicional», sem repetir', async () => {
    h.extraOf = 'p-dir';
    h.extraRows = [
      { employees: { id: 'e9', name: 'Ana Silva', is_active: true } },
      { employees: { id: 'e1', name: 'Inês Ricardo', is_active: true } },
    ];
    renderIt();
    await userEvent.click(screen.getByRole('button', { name: /Ver as 2 pessoas/ }));
    const ana = await screen.findByRole('link', { name: /Ana Silva/ });
    expect(ana).toHaveTextContent('adicional');
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /Inês Ricardo/ })).not.toHaveTextContent('adicional');
  });

  it('vazio', async () => {
    h.rows = [];
    renderIt();
    await userEvent.click(screen.getByRole('button', { name: /Ver as 2 pessoas/ }));
    expect(await screen.findByText('Ninguém com este nome na ficha.')).toBeInTheDocument();
  });

  it('erro mostra «Tentar outra vez», que recupera', async () => {
    h.fail = 1;
    renderIt();
    await userEvent.click(screen.getByRole('button', { name: /Ver as 2 pessoas/ }));
    expect(await screen.findByText('Não foi possível carregar.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }));
    expect(await screen.findByText('Inês Ricardo')).toBeInTheDocument();
  });

  it('teclado: Enter abre, Tab chega ao nome, Enter abre a ficha; Esc fecha', async () => {
    const user = userEvent.setup();
    renderIt();
    const button = screen.getByRole('button', { name: /Ver as 2 pessoas/ });
    button.focus();
    await user.keyboard('{Enter}');
    await screen.findByText('Inês Ricardo');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText('Inês Ricardo')).toBeNull());
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    await screen.findByText('Inês Ricardo');
    await waitFor(() =>
      expect(document.activeElement?.closest('[role="dialog"]') ?? document.activeElement).not.toBe(
        document.body
      )
    );
    await user.tab();
    const focused = document.activeElement as HTMLElement;
    expect(focused.tagName).toBe('A');
    await user.keyboard('{Enter}');
    expect(await screen.findByText(/Ficha e/)).toBeInTheDocument();
  });
});
