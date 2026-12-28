import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from '@/test/memorySupabase';
import { queryWrapper } from '@/test/queryWrapper';
import DepartmentsPage from '../pages/DepartmentsPage';
import FunctionsPage from '../pages/FunctionsPage';

// Páginas «Funções e permissões» e «Departamentos» (docs/departamentos-funcoes.md).
const h = vi.hoisted(() => ({ toast: vi.fn(), isSuperAdmin: true }));
vi.mock('@/integrations/supabase/client', () => import('@/test/memorySupabase'));
vi.mock('@/components/ui/dropdown-menu', () => import('@/test/radixDropdownMenu'));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }), toast: h.toast }));
vi.mock('@/hooks/useAdminPermissions', async importOriginal => ({
  ...(await importOriginal<typeof import('@/hooks/useAdminPermissions')>()),
  useAdminPermissions: () => ({
    isSuperAdmin: h.isSuperAdmin,
    canView: () => h.isSuperAdmin,
    canExecuteTopic: () => h.isSuperAdmin,
  }),
}));
vi.mock('@/components/admin/CompanyScopeNotice', () => ({ CompanyScopeNotice: () => null }));
vi.mock('@/modules/admin/hooks/usePersonAvatars', () => ({ usePersonAvatars: () => () => null }));
vi.mock('@/modules/admin/hooks/useAdminPeople', () => ({
  ADMIN_PEOPLE_KEY: ['admin', 'people'],
  useAdminPeople: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
// O Select da Radix não abre no jsdom.
vi.mock('@/components/ui/select', () => ({
  Select: (props: {
    value: string;
    onValueChange: (value: string) => void;
    children: React.ReactNode;
  }) => (
    <select value={props.value} onChange={event => props.onValueChange(event.target.value)}>
      <option value="">Escolher</option>
      {props.children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

const position = (id: string, name: string, department_id: string | null) => ({
  id,
  name,
  department_id,
});
const stored = (id: string) => memory.tables.job_positions.find(row => row.id === id);
const names = (table: string) => memory.tables[table].map(row => row.name);

beforeEach(() => {
  h.toast.mockClear();
  h.isSuperAdmin = true;
  sessionStorage.clear();
  memory.reset();
  memory.tables = {
    departments: [
      { id: 'd-tvde', name: 'TVDE' },
      { id: 'd-ofi', name: 'Oficina' },
      { id: 'd-fin', name: 'Financeiro' },
    ],
    job_positions: [
      position('p-dir', 'Diretor TVDE', 'd-tvde'),
      position('p-ges', 'Gestor TVDE', 'd-tvde'),
      position('p-mec', 'Mecânico', 'd-ofi'),
    ],
    employees: [{ id: 'e-1', position: 'Mecânico', department: 'Oficina' }],
    admin_groups: [],
  };
  memory.rpc.position_permission_group = args => `grp-${args._position_id}`;
  memory.rpc.position_admin_summary = () => [
    { position_id: 'p-dir', group_id: 'g', admin_enabled: true, permission_count: 4 },
  ];
  memory.rpc.org_department_leads = () => [];
});

const open = (page: 'funcoes' | 'departamentos', search = '') =>
  render(
    <MemoryRouter initialEntries={[`/${search}`]}>
      {page === 'funcoes' ? <FunctionsPage /> : <DepartmentsPage />}
    </MemoryRouter>,
    { wrapper: queryWrapper() }
  );
const list = () => screen.findByRole('navigation', { name: 'Funções' });
const inList = async (name: RegExp) => within(await list()).findByRole('button', { name });
const press = async (name: string, role: 'button' | 'menuitem' = 'button') =>
  userEvent.click(await screen.findByRole(role, { name }));
const writeName = async (value: string) => {
  const box = await screen.findByRole('textbox', { name: 'Nome' });
  await userEvent.clear(box);
  await userEvent.type(box, value);
};
const itemMenu = async (department: string, option: string) => {
  const box = (await screen.findByRole('heading', { name: department })).parentElement!;
  await userEvent.click(within(box).getByRole('menuitem', { name: option }));
};

describe('Funções e permissões', () => {
  it('separa quem administra e abre a função pedida no endereço', async () => {
    open('funcoes', '?f=p-mec');
    expect(await inList(/Mecânico/)).toHaveAttribute('aria-current');
    await waitFor(() => expect(screen.getByText('Administram')).toBeInTheDocument());
    expect(screen.getByText('Sem administração')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Mecânico' })).toBeInTheDocument();
  });

  it('quem não é Super Admin vê a lista, sem criar nem mudar', async () => {
    h.isSuperAdmin = false;
    open('funcoes');
    await inList(/Mecânico/);
    expect(screen.queryByRole('button', { name: 'Nova função' })).toBeNull();
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(screen.queryByText('Administram')).toBeNull();
  });

  it('cria uma função no departamento escolhido e abre-a logo', async () => {
    open('funcoes', '?f=p-mec');
    await inList(/Mecânico/);
    await press('Nova função');
    await writeName('Bate-chapas');
    await press('Criar');
    expect(await screen.findByRole('heading', { name: 'Bate-chapas' })).toBeInTheDocument();
    expect(memory.tables.job_positions.at(-1)).toMatchObject({ department_id: 'd-ofi' });
  });

  it('nome repetido: avisa e o que se escreveu continua lá', async () => {
    memory.fail['insert job_positions'] = { code: '23505', message: 'duplicate' };
    open('funcoes');
    await inList(/Mecânico/);
    await press('Nova função');
    await writeName('gestor tvde');
    await press('Criar');
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Já existe um item com esse nome.' })
      )
    );
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('gestor tvde');
  });

  it('muda o nome pelo menu', async () => {
    open('funcoes', '?f=p-ges');
    await inList(/Gestor TVDE/);
    await press('Mudar o nome', 'menuitem');
    await writeName('Gestor de Motoristas');
    await press('Guardar');
    expect(await inList(/Gestor de Motoristas/)).toBeInTheDocument();
  });

  it('muda de departamento só depois de confirmar', async () => {
    open('funcoes', '?f=p-dir');
    await inList(/Diretor TVDE/);
    await press('Mudar de departamento', 'menuitem');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Mudar' })).toBeDisabled();
    expect(within(dialog).queryByRole('option', { name: 'TVDE' })).toBeNull();
    await userEvent.selectOptions(within(dialog).getByRole('combobox'), 'd-ofi');
    expect(stored('p-dir')?.department_id).toBe('d-tvde');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mudar' }));
    await waitFor(() => expect(stored('p-dir')?.department_id).toBe('d-ofi'));
  });

  it('apaga uma função, dizendo quantas pessoas a têm', async () => {
    open('funcoes', '?f=p-mec');
    await inList(/Mecânico/);
    await press('Apagar função', 'menuitem');
    expect(await screen.findByText(/1 pessoa tem este nome na ficha/)).toBeInTheDocument();
    await press('Eliminar');
    await waitFor(() => expect(names('job_positions')).not.toContain('Mecânico'));
  });

  it('com alterações por guardar, pergunta antes de mudar de função', async () => {
    open('funcoes', '?f=p-dir');
    await userEvent.click(await screen.findByRole('switch', { name: 'Acesso de administrador' }));
    expect(screen.getByRole('button', { name: 'Nova função' })).toBeDisabled();
    await userEvent.click(await inList(/Mecânico/));
    expect(await screen.findByText('Sair sem guardar?')).toBeInTheDocument();
    await press('Sair sem guardar');
    expect(await screen.findByRole('heading', { name: 'Mecânico' })).toBeInTheDocument();
  });

  it('com alterações por guardar, sair por uma ligação também pergunta', async () => {
    open('funcoes', '?f=p-mec');
    const people = await screen.findByRole('link', { name: '1 pessoa' });
    await userEvent.click(await screen.findByRole('switch', { name: 'Acesso de administrador' }));
    await userEvent.click(people);
    expect(await screen.findByText('Sair sem guardar?')).toBeInTheDocument();
    await press('Cancelar');
    expect(screen.getByRole('heading', { name: 'Mecânico' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
  });

  it('ligar o acesso reordena a lista mas não troca a função aberta', async () => {
    memory.rpc.position_admin_summary = () => [];
    open('funcoes');
    expect(await screen.findByRole('heading', { name: 'Diretor TVDE' })).toBeInTheDocument();
    memory.rpc.position_admin_summary = () => [
      { position_id: 'p-mec', group_id: 'g', admin_enabled: true, permission_count: 1 },
    ];
    await press('Mudar o nome', 'menuitem');
    await writeName('Diretor da TVDE');
    await press('Guardar');
    expect(await screen.findByText('Administram')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Diretor da TVDE' })).toBeInTheDocument();
  });

  it('erro ao carregar não se confunde com «ainda não há funções»', async () => {
    memory.fail['select job_positions'] = { message: 'rede' };
    open('funcoes');
    const retry = await screen.findByRole('button', { name: 'Tentar de novo' });
    expect(screen.queryByText('Ainda não há funções.')).toBeNull();
    memory.fail = {};
    await userEvent.click(retry);
    expect(await inList(/Mecânico/)).toBeInTheDocument();
  });

  it('sem funções, diz que ainda não há', async () => {
    memory.tables.job_positions = [];
    open('funcoes');
    expect(await screen.findByText('Ainda não há funções.')).toBeInTheDocument();
  });
});

describe('Departamentos', () => {
  it('cria e muda o nome', async () => {
    open('departamentos');
    await screen.findByRole('heading', { name: 'TVDE' });
    await press('Novo departamento');
    await writeName('Limpeza');
    await press('Criar');
    expect(await screen.findByRole('heading', { name: 'Limpeza' })).toBeInTheDocument();
    await itemMenu('Oficina', 'Editar');
    await writeName('Mecânica');
    await press('Guardar');
    expect(await screen.findByRole('heading', { name: 'Mecânica' })).toBeInTheDocument();
  });

  it('apaga um departamento vazio', async () => {
    open('departamentos');
    await itemMenu('Financeiro', 'Apagar');
    await press('Eliminar');
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Financeiro' })).toBeNull());
    expect(names('departments')).not.toContain('Financeiro');
  });

  it('com funções: avisa antes, e se a base recusar mostra porquê', async () => {
    memory.fail['delete departments'] = { code: '23503', message: 'fk' };
    open('departamentos');
    await itemMenu('TVDE', 'Apagar');
    expect(await screen.findByText(/Ainda tem 2 funções/)).toBeInTheDocument();
    await press('Eliminar');
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Este departamento ainda tem funções. Mova-as ou apague-as primeiro.',
        })
      )
    );
    expect(names('departments')).toContain('TVDE');
  });

  it('erro ao carregar não se confunde com «ainda não há departamentos»', async () => {
    memory.fail['select departments'] = { message: 'rede' };
    open('departamentos');
    const retry = await screen.findByRole('button', { name: 'Tentar de novo' });
    expect(screen.queryByText('Ainda não há departamentos.')).toBeNull();
    memory.fail = {};
    await userEvent.click(retry);
    expect(await screen.findByRole('heading', { name: 'TVDE' })).toBeInTheDocument();
  });
});
