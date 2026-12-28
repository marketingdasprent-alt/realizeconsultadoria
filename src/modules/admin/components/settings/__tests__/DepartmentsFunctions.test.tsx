import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Funções dentro dos departamentos (docs/departamentos-funcoes.md). Base de dados simulada em memória.
type Row = { id: string; name: string; department_id?: string | null };
const h = vi.hoisted(() => ({
  db: { departments: [] as Row[], job_positions: [] as Row[] },
  usage: { departments: new Map<string, number>(), job_positions: new Map<string, number>() },
  fail: { departmentsList: false, positionsList: false },
  toast: vi.fn(),
  seq: 0,
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('../../../services/catalogService', () => {
  const sort = (rows: Row[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  const norm = (s: string) => s.trim().toLowerCase();
  const dup = (kind: 'departments' | 'job_positions', name: string, id?: string) =>
    h.db[kind].some(r => norm(r.name) === norm(name) && r.id !== id);
  return {
    catalogService: {
      list: async (kind: 'departments' | 'job_positions') => {
        if (kind === 'departments' && h.fail.departmentsList)
          return { data: [], error: new Error('rede') };
        return { data: sort(h.db[kind]).map(r => ({ id: r.id, name: r.name })), error: null };
      },
      usage: async (kind: 'departments' | 'job_positions') => ({
        data: h.usage[kind],
        error: null,
      }),
      create: async (kind: 'departments' | 'job_positions', name: string) => {
        if (dup(kind, name))
          return { data: null, error: new Error('Já existe um item com esse nome.') };
        const row = { id: `${kind}-${++h.seq}`, name: name.trim(), department_id: null };
        h.db[kind].push(row);
        return { data: { id: row.id, name: row.name }, error: null };
      },
      rename: async (kind: 'departments' | 'job_positions', id: string, name: string) => {
        if (dup(kind, name, id)) return { error: new Error('Já existe um item com esse nome.') };
        h.db[kind].find(r => r.id === id)!.name = name.trim();
        return { error: null };
      },
      remove: async (kind: 'departments' | 'job_positions', id: string) => {
        if (kind === 'departments' && h.db.job_positions.some(p => p.department_id === id))
          return {
            error: new Error('Este departamento ainda tem funções. Mova-as ou apague-as primeiro.'),
          };
        h.db[kind] = h.db[kind].filter(r => r.id !== id);
        return { error: null };
      },
    },
    positionService: {
      list: async () => {
        if (h.fail.positionsList) return { data: [], error: new Error('rede') };
        return {
          data: sort(h.db.job_positions).map(r => ({
            id: r.id,
            name: r.name,
            departmentId: r.department_id ?? null,
          })),
          error: null,
        };
      },
      create: async (name: string, departmentId: string) => {
        if (dup('job_positions', name))
          return { data: null, error: new Error('Já existe um item com esse nome.') };
        const row = {
          id: `job_positions-${++h.seq}`,
          name: name.trim(),
          department_id: departmentId,
        };
        h.db.job_positions.push(row);
        return { data: { id: row.id, name: row.name, departmentId }, error: null };
      },
      move: async (id: string, departmentId: string) => {
        h.db.job_positions.find(r => r.id === id)!.department_id = departmentId;
        return { error: null };
      },
    },
  };
});

import { CatalogCombobox } from '../../employee/CatalogCombobox';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => {};
});

const wrap = (ui: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

beforeEach(() => {
  vi.clearAllMocks();
  h.seq = 0;
  h.fail = { departmentsList: false, positionsList: false };
  h.db.departments = [
    { id: 'd-tvde', name: 'TVDE' },
    { id: 'd-ofi', name: 'Oficina' },
    { id: 'd-vazio', name: 'Financeiro' },
  ];
  h.db.job_positions = [
    { id: 'p-gestor', name: 'Gestor TVDE', department_id: 'd-tvde' },
    { id: 'p-dir', name: 'Diretor TVDE', department_id: 'd-tvde' },
    { id: 'p-mec', name: 'Mecânico', department_id: 'd-ofi' },
    { id: 'p-solta', name: 'Diretor Financeiro', department_id: null },
  ];
  h.usage.departments = new Map([['TVDE', 9]]);
  h.usage.job_positions = new Map([['Gestor TVDE', 6]]);
});

/** Ficha: Departamento e Função ligados como no EmployeeWorkFields. */
const Ficha = ({ dep = '', pos = '' }: { dep?: string; pos?: string }) => {
  const [department, setDepartment] = useState(dep);
  const [position, setPosition] = useState(pos);
  return (
    <>
      <button type="button" onClick={() => setDepartment('Oficina')}>
        mudar para Oficina
      </button>
      <button type="button" onClick={() => setDepartment('TVDE')}>
        mudar para TVDE
      </button>
      <output data-testid="pos">{position}</output>
      <CatalogCombobox
        kind="job_positions"
        noun="função"
        placeholder="Escolher função"
        value={position}
        department={department}
        onChange={setPosition}
      />
    </>
  );
};

const openCombo = async () => {
  await userEvent.click(screen.getByRole('combobox'));
  return screen.findByPlaceholderText('Procurar…');
};
const options = () => screen.getAllByRole('option').map(o => o.textContent?.trim());

describe('Ficha → Função por departamento (CatalogCombobox)', () => {
  it('com departamento: só as dele mais as sem departamento', async () => {
    wrap(<Ficha dep="TVDE" />);
    await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument());
    await openCombo();
    await waitFor(() =>
      expect(options()).toEqual(['Diretor Financeiro', 'Diretor TVDE', 'Gestor TVDE'])
    );
  });

  it('sem departamento: mostra todas e não deixa criar', async () => {
    wrap(<Ficha />);
    const search = await openCombo();
    await waitFor(() => expect(options()).toHaveLength(4));
    await userEvent.type(search, 'Pintor');
    expect(screen.queryByRole('button', { name: /Criar função/ })).toBeNull();
    expect(screen.getByText(/Escolha primeiro o departamento/)).toBeInTheDocument();
  });

  it('criar pela ficha põe a função no departamento escolhido', async () => {
    wrap(<Ficha dep="Oficina" />);
    const search = await openCombo();
    await userEvent.type(search, 'Pintor');
    await userEvent.click(
      await screen.findByRole('button', { name: /Criar função "Pintor" em Oficina/ })
    );
    await waitFor(() => expect(screen.getByTestId('pos')).toHaveTextContent('Pintor'));
    expect(h.db.job_positions.find(p => p.name === 'Pintor')?.department_id).toBe('d-ofi');
  });

  it('não oferece criar um nome que já existe noutro departamento', async () => {
    wrap(<Ficha dep="Oficina" />);
    const search = await openCombo();
    await waitFor(() => expect(options().length).toBeGreaterThan(0));
    await userEvent.type(search, 'gestor tvde');
    expect(screen.queryByRole('button', { name: /Criar função/ })).toBeNull();
  });

  it('mudar o departamento limpa a função de outro departamento', async () => {
    wrap(<Ficha dep="TVDE" pos="Gestor TVDE" />);
    await openCombo();
    await waitFor(() => expect(options().length).toBe(3));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'mudar para Oficina' }));
    await waitFor(() => expect(screen.getByTestId('pos')).toHaveTextContent(''));
  });

  it('mudar o departamento mantém uma função sem departamento', async () => {
    wrap(<Ficha dep="TVDE" pos="Diretor Financeiro" />);
    await openCombo();
    await waitFor(() => expect(options().length).toBe(3));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'mudar para Oficina' }));
    await new Promise(r => setTimeout(r, 50));
    expect(screen.getByTestId('pos')).toHaveTextContent('Diretor Financeiro');
  });

  it('abrir uma ficha antiga com função de outro departamento não limpa e marca-a', async () => {
    wrap(<Ficha dep="Oficina" pos="Gestor TVDE" />);
    await openCombo();
    await waitFor(() => expect(screen.getByText('(de outro departamento)')).toBeInTheDocument());
    expect(screen.getByTestId('pos')).toHaveTextContent('Gestor TVDE');
  });
});
