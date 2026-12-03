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
// O Select da Radix não abre no jsdom: um <select> nativo com o mesmo nome acessível.
vi.mock('@/components/ui/select', () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select data-testid="move" value={value} onChange={e => onValueChange(e.target.value)}>
      <option value="">Escolher departamento</option>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));
// O menu «⋯» da Radix não abre no jsdom: o gatilho e os itens como botões simples.
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuSeparator: () => null,
  DropdownMenuItem: ({
    children,
    onSelect,
  }: {
    children: React.ReactNode;
    onSelect: () => void;
  }) => (
    <button type="button" role="menuitem" onClick={onSelect}>
      {children}
    </button>
  ),
}));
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

import { DepartmentsManager } from '../DepartmentsManager';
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

const deptButton = (name: RegExp) => screen.findByRole('button', { name });
/** Abre o menu «⋯» de uma função e carrega numa ação. */
const rowAction = async (fn: string, action: string) => {
  const row = screen.getByText(fn).closest('li')!;
  await userEvent.click(within(row).getByRole('menuitem', { name: action }));
};

describe('Configurações → Equipa (DepartmentsManager)', () => {
  it('lista os departamentos à esquerda e mostra as funções do escolhido à direita', async () => {
    wrap(<DepartmentsManager />);
    // O primeiro por ordem alfabética fica escolhido
    expect(await screen.findByRole('region', { name: 'Financeiro' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^TVDEs*2 funções/ }));
    expect(screen.getByRole('button', { name: /^TVDE\s*2 funções/ })).toHaveAttribute(
      'aria-current',
      'true'
    );
    expect(screen.getByRole('button', { name: /^Oficina\s*1 função/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Financeiro\s*0 funções/ })).toBeInTheDocument();
    expect(screen.getByText('Gestor TVDE')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ver as 6 pessoas/ })).toBeInTheDocument();
    expect(screen.queryByText('Mecânico')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /^Oficina\s*1 função/ }));
    expect(screen.getByRole('region', { name: 'Oficina' })).toBeInTheDocument();
    expect(screen.getByText('Mecânico')).toBeInTheDocument();
    expect(screen.queryByText('Gestor TVDE')).toBeNull();
  });

  it('a pesquisa encontra funções e departamentos sem acentos nem maiúsculas', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^TVDE/));
    const search = screen.getByRole('textbox', { name: 'Procurar função ou departamento' });
    await userEvent.type(search, 'mecanico');
    expect(screen.queryByRole('button', { name: /^TVDE/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Oficina\s*1 função/ })).toBeInTheDocument();
    expect(screen.getByText('Mecânico')).toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, 'tvde');
    expect(screen.getByText('Gestor TVDE')).toBeInTheDocument();
    expect(screen.getByText('Diretor TVDE')).toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, 'xyz');
    expect(screen.getByText('Nenhum departamento ou função com esse nome.')).toBeInTheDocument();
  });

  it('«Nova função em X» cria dentro desse departamento', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^Oficina/));
    const input = screen.getByRole('textbox', { name: 'Nome da nova função em Oficina' });
    expect(input).toHaveAttribute('placeholder', 'Nova função em Oficina');
    await userEvent.type(input, 'Bate-chapas{Enter}');
    await waitFor(() =>
      expect(h.db.job_positions.find(p => p.name === 'Bate-chapas')?.department_id).toBe('d-ofi')
    );
    expect(await screen.findByRole('button', { name: /^Oficina\s*2 funções/ })).toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('novo departamento fica escolhido', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^TVDE/));
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Nome do novo departamento' }),
      'Limpeza{Enter}'
    );
    expect(await screen.findByRole('region', { name: 'Limpeza' })).toBeInTheDocument();
    expect(h.db.departments.some(d => d.name === 'Limpeza')).toBe(true);
  });

  it('nome repetido numa função dá o aviso e não limpa o campo', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^Oficina/));
    const input = screen.getByRole('textbox', { name: 'Nome da nova função em Oficina' });
    await userEvent.type(input, 'gestor tvde{Enter}');
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Já existe um item com esse nome.' })
      )
    );
    expect(input).toHaveValue('gestor tvde');
  });

  it('muda o nome de uma função (menu «⋯») e de um departamento', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^TVDE/));
    await rowAction('Gestor TVDE', 'Mudar o nome');
    const box = screen.getByRole('textbox', { name: /Novo nome para a função Gestor TVDE/ });
    await userEvent.clear(box);
    await userEvent.type(box, 'Gestor de Motoristas{Enter}');
    expect(await screen.findByText('Gestor de Motoristas')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Oficina\s*1 função/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Mudar o nome de Oficina' }));
    const dep = screen.getByRole('textbox', { name: /Novo nome para o departamento Oficina/ });
    await userEvent.clear(dep);
    await userEvent.type(dep, 'Mecânica{Enter}');
    expect(await screen.findByRole('button', { name: /^Mecânica\s*1 função/ })).toBeInTheDocument();
  });

  it('muda uma função de departamento só pelo menu e com confirmação', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^TVDE/));
    const row = screen.getByText('Diretor TVDE').closest('li')!;
    expect(within(row).queryByTestId('move')).toBeNull();
    await rowAction('Diretor TVDE', 'Mudar de departamento');
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Mudar' });
    expect(confirm).toBeDisabled();
    expect(within(dialog).queryByRole('option', { name: 'TVDE' })).toBeNull();
    await userEvent.selectOptions(within(dialog).getByTestId('move'), 'd-ofi');
    expect(h.db.job_positions.find(p => p.id === 'p-dir')?.department_id).not.toBe('d-ofi');
    await userEvent.click(confirm);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(h.db.job_positions.find(p => p.id === 'p-dir')?.department_id).toBe('d-ofi')
    );
    expect(await screen.findByRole('button', { name: /^TVDE\s*1 função/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Oficina\s*2 funções/ })).toBeInTheDocument();
  });

  it('apaga uma função e um departamento vazio', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^Oficina/));
    await rowAction('Mecânico', 'Apagar');
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(h.db.job_positions.some(p => p.id === 'p-mec')).toBe(false));

    await userEvent.click(screen.getByRole('button', { name: /^Financeiro\s*0 funções/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Apagar Financeiro' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Financeiro\s*0 funções/ })).toBeNull()
    );
  });

  it('apagar um departamento com funções mostra a mensagem e não apaga', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^TVDE/));
    await userEvent.click(screen.getByRole('button', { name: 'Apagar TVDE' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Este departamento ainda tem funções. Mova-as ou apague-as primeiro.',
        })
      )
    );
    expect(screen.getByRole('button', { name: /^TVDE\s*2 funções/ })).toBeInTheDocument();
  });

  it('«Sem departamento» só aparece com funções nele e deixa escolher o departamento', async () => {
    wrap(<DepartmentsManager />);
    await userEvent.click(await deptButton(/^Sem departamento\s*1 função/));
    await rowAction('Diretor Financeiro', 'Escolher departamento');
    const dialog = await screen.findByRole('dialog');
    await userEvent.selectOptions(within(dialog).getByTestId('move'), 'd-vazio');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mudar' }));
    await waitFor(() => expect(screen.queryByText(/Sem departamento/)).toBeNull());
    expect(screen.getByRole('button', { name: /^Financeiro\s*1 função/ })).toBeInTheDocument();
  });

  it('sem departamentos mostra o estado vazio', async () => {
    h.db.departments = [];
    h.db.job_positions = [];
    wrap(<DepartmentsManager />);
    expect(await screen.findByText(/Ainda não há departamentos/)).toBeInTheDocument();
  });

  it('erro ao carregar as funções mostra «Tentar outra vez», que recupera', async () => {
    h.fail.positionsList = true;
    wrap(<DepartmentsManager />);
    const retry = await screen.findByRole('button', { name: 'Tentar outra vez' });
    h.fail.positionsList = false;
    await userEvent.click(retry);
    expect(await screen.findByRole('button', { name: /^TVDE\s*2 funções/ })).toBeInTheDocument();
  });

  it('erro ao carregar os departamentos não se confunde com «ainda não há departamentos»', async () => {
    h.fail.departmentsList = true;
    wrap(<DepartmentsManager />);
    await waitFor(() => expect(screen.queryByPlaceholderText(/Novo departamento/)).not.toBeNull());
    await new Promise(r => setTimeout(r, 50));
    expect(screen.queryByText(/Ainda não há departamentos/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Tentar outra vez' })).toBeInTheDocument();
  });

  it('teclado: Enter escolhe o departamento; pessoas, lápis, lixo e «⋯» têm nome', async () => {
    const user = userEvent.setup();
    wrap(<DepartmentsManager />);
    const oficina = await deptButton(/^Oficina/);
    oficina.focus();
    await user.keyboard('{Enter}');
    expect(oficina).toHaveAttribute('aria-current', 'true');
    await userEvent.click(screen.getByRole('button', { name: /^TVDE\s*2 funções/ }));
    expect(screen.getByRole('button', { name: 'Ver as 9 pessoas de TVDE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mudar o nome de TVDE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apagar TVDE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mais ações de Gestor TVDE' })).toBeInTheDocument();
  });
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
