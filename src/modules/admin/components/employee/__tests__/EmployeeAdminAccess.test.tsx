import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Ficha do colaborador → «É administrador» (docs/admin-na-ficha.md). Tudo simulado.
const h = vi.hoisted(() => ({
  account: {} as Record<string, unknown>,
  userId: 'me',
  groups: vi.fn(),
  state: vi.fn(),
  save: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('../../../hooks/useEmployeeAdminAccount', () => ({
  useEmployeeAdminAccount: () => h.account,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: h.userId } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('../../../services/employeeAdminService', async importOriginal => {
  const real = await importOriginal<typeof import('../../../services/employeeAdminService')>();
  return {
    ...real,
    employeeAdminService: { groups: h.groups, state: h.state, save: h.save },
  };
});

import { EmployeeAdminAccountCard } from '../EmployeeAdminAccountCard';

const baseAccount = {
  isSuperAdmin: true,
  isLoading: false,
  linked: null,
  sameAccount: false,
  options: [],
  suggestion: null,
  isSaving: false,
  link: vi.fn(),
};
const GROUPS = [
  { id: 'g1', name: 'Financeiro', description: 'Faturas', isSuperAdmin: false },
  { id: 'g2', name: 'Super Admin', description: null, isSuperAdmin: true },
];
const ana = { id: 'emp-1', name: 'Ana Silva', user_id: 'user-ana', admin_user_id: null };

const renderCard = (employee: typeof ana = ana) => {
  const onChanged = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <EmployeeAdminAccountCard employee={employee} onChanged={onChanged} />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { onChanged };
};

beforeEach(() => {
  vi.clearAllMocks();
  h.account = { ...baseAccount };
  h.userId = 'me';
  h.groups.mockResolvedValue(GROUPS);
  h.state.mockResolvedValue({ isAdmin: false, groupIds: [] });
  h.save.mockResolvedValue({ error: null });
});

describe('Acesso de administrador na ficha', () => {
  it('não aparece para quem não é super admin', () => {
    h.account = { ...baseAccount, isSuperAdmin: false };
    renderCard();
    expect(screen.queryByText('Acesso de administrador')).toBeNull();
  });

  it('ficha sem conta na app: aviso e nada para marcar', () => {
    renderCard({ ...ana, user_id: null });
    expect(screen.getByText(/ainda não tem conta na app/)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(h.state).not.toHaveBeenCalled();
    expect(screen.queryByText(/conta de admin à parte/)).toBeNull();
  });

  it('já não oferece ligar uma conta de admin à parte', async () => {
    const other = { userId: 'adm-x', name: 'Ana Admin', email: 'ana.admin@x.pt' };
    h.account = { ...baseAccount, options: [other], suggestion: other };
    renderCard();
    expect(await screen.findByRole('switch', { name: /É administrador/ })).toBeInTheDocument();
    expect(screen.queryByText(/conta de admin à parte/)).toBeNull();
    expect(screen.queryByText(/Parece ser a mesma pessoa/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Ligar/ })).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('conta de admin à parte ligada: mostra Desligar e não o interruptor', async () => {
    const link = vi.fn();
    h.account = {
      ...baseAccount,
      link,
      linked: { userId: 'adm-ana', name: 'Ana Admin', email: 'ana.admin@x.pt' },
    };
    renderCard({ ...ana, admin_user_id: 'adm-ana' });
    expect(screen.getByText('ana.admin@x.pt')).toBeInTheDocument();
    expect(screen.getByText(/Desligue-a para passar a usar o mesmo login/)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Desligar/ }));
    expect(link).toHaveBeenCalledWith(null);
  });

  it('a própria ficha fica só de leitura', async () => {
    h.userId = 'user-ana';
    h.state.mockResolvedValue({ isAdmin: true, groupIds: ['g1'] });
    renderCard();
    const sw = await screen.findByRole('switch', { name: /É administrador/ });
    expect(sw).toBeDisabled();
    expect(screen.getByText(/Não pode alterar o seu próprio acesso/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Financeiro/ })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Guardar|Retirar/ })).toBeNull();
  });

  it('dar acesso: exige um grupo, guarda com os grupos e avisa', async () => {
    const { onChanged } = renderCard();
    await userEvent.click(await screen.findByRole('switch', { name: /É administrador/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha pelo menos um grupo.');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    await userEvent.click(screen.getByRole('checkbox', { name: /Financeiro/ }));
    expect(screen.queryByRole('alert')).toBeNull();
    h.state.mockResolvedValue({ isAdmin: true, groupIds: ['g1'] });
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(h.save).toHaveBeenCalledWith('emp-1', ['g1']);
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(h.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Acesso de administrador guardado' })
    );
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull());
  });

  it('Cancelar volta ao que está gravado', async () => {
    h.state.mockResolvedValue({ isAdmin: true, groupIds: ['g1'] });
    renderCard();
    await userEvent.click(await screen.findByRole('checkbox', { name: /Super Admin/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('checkbox', { name: /Super Admin/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Financeiro/ })).toBeChecked();
    expect(h.save).not.toHaveBeenCalled();
  });

  it('Retirar acesso manda a lista vazia', async () => {
    h.state.mockResolvedValue({ isAdmin: true, groupIds: ['g1'] });
    renderCard();
    await userEvent.click(await screen.findByRole('switch', { name: /É administrador/ }));
    expect(screen.queryByRole('checkbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Retirar acesso' }));
    expect(h.save).toHaveBeenCalledWith('emp-1', []);
  });

  it.each([
    ['42501', 'Só um super admin pode dar ou tirar acesso de administrador.'],
    ['22023', 'Esta pessoa já administra outra empresa. Um administrador só gere uma empresa.'],
    ['55000', 'Não pode retirar o último administrador da empresa.'],
  ])('erro %s mostra o texto do servidor', async (code, message) => {
    h.state.mockResolvedValue({ isAdmin: true, groupIds: ['g1'] });
    h.save.mockResolvedValue({ error: { code, message } });
    renderCard();
    await userEvent.click(await screen.findByRole('switch', { name: /É administrador/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Retirar acesso' }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: message, variant: 'destructive' })
      )
    );
    expect(screen.getByRole('button', { name: 'Retirar acesso' })).toBeEnabled();
  });

  it.each([
    [{ code: '23505', message: 'duplicate key value violates unique constraint' }],
    [{ code: 'PGRST202', message: 'Could not find the function' }],
    [{ message: 'Failed to fetch' }],
  ])('outros erros mostram a mensagem genérica (%o)', async error => {
    h.save.mockResolvedValue({ error });
    renderCard();
    await userEvent.click(await screen.findByRole('switch', { name: /É administrador/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Financeiro/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Não foi possível guardar. Tente outra vez.' })
      )
    );
  });

  it('erro ao carregar mostra «Tentar outra vez», que volta a pedir', async () => {
    h.state.mockRejectedValueOnce(new Error('rede'));
    renderCard();
    const retry = await screen.findByRole('button', { name: 'Tentar outra vez' });
    expect(screen.getByText(/Não foi possível carregar/)).toBeInTheDocument();
    await userEvent.click(retry);
    expect(await screen.findByRole('switch', { name: /É administrador/ })).toBeInTheDocument();
    expect(h.state).toHaveBeenCalledTimes(2);
  });

  it('a conta num grupo que entretanto foi desativado ainda consegue guardar', async () => {
    // g-old está em admin_group_members mas já não aparece na lista (só grupos ativos).
    h.state.mockResolvedValue({ isAdmin: true, groupIds: ['g1', 'g-old'] });
    renderCard();
    await userEvent.click(await screen.findByRole('checkbox', { name: /Super Admin/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    // O servidor recusa grupos inativos («Grupo de acesso inválido.»).
    expect(h.save).toHaveBeenCalledWith('emp-1', expect.not.arrayContaining(['g-old']));
  });

  it('teclado: Tab chega ao interruptor e aos grupos; Espaço marca', async () => {
    const user = userEvent.setup();
    renderCard();
    const sw = await screen.findByRole('switch', { name: /É administrador/ });
    sw.focus();
    await user.keyboard(' ');
    expect(sw).toBeChecked();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: /Financeiro/ })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: /Financeiro/ })).toBeChecked();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveFocus();
  });
});
