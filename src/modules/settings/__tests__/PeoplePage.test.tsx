import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from '@/test/memorySupabase';
import { queryWrapper } from '@/test/queryWrapper';
import PeoplePage from '../pages/PeoplePage';

const h = vi.hoisted(() => {
  const person = (id: string, name: string, position: string, is_active = true) => ({
    id,
    name,
    position,
    is_active,
    user_id: null,
    department: 'TVDE',
    companies: { name: 'Empresa A' },
  });
  return {
    people: [
      person('e-ana', 'Ana', 'Mecânico'),
      person('e-rui', 'Rui', 'Mecânico', false),
      person('e-eva', 'Eva', 'Gestor TVDE'),
    ],
    update: vi.fn(async () => ({ error: null })),
  };
});
vi.mock('@/integrations/supabase/client', () => import('@/test/memorySupabase'));
vi.mock('@/hooks/useAdminPermissions', async importOriginal => ({
  ...(await importOriginal<typeof import('@/hooks/useAdminPermissions')>()),
  useAdminPermissions: () => ({
    isSuperAdmin: true,
    canView: () => true,
    canExecuteTopic: () => true,
  }),
}));
vi.mock('@/components/admin/CompanyScopeNotice', () => ({ CompanyScopeNotice: () => null }));
vi.mock('@/modules/admin/hooks/usePersonAvatars', () => ({ usePersonAvatars: () => () => null }));
vi.mock('@/modules/admin/hooks/useAdminPeople', () => ({
  ADMIN_PEOPLE_KEY: ['admin', 'people'],
  useAdminPeople: () => ({ data: h.people, isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('@/modules/admin/services/employeeService', () => ({
  employeeService: { update: h.update },
}));

beforeEach(() => {
  h.update.mockClear();
  memory.reset();
  memory.tables = {
    departments: [{ id: 'd-tvde', name: 'TVDE' }],
    job_positions: [
      { id: 'p-mec', name: 'Mecânico', department_id: 'd-tvde' },
      { id: 'p-ges', name: 'Gestor TVDE', department_id: 'd-tvde' },
    ],
    employees: [],
    admin_groups: [],
    employee_extra_positions: [{ employee_id: 'e-eva', position_id: 'p-mec' }],
  };
  memory.rpc.position_admin_summary = () => [];
});

const open = (search = '') =>
  render(
    <MemoryRouter initialEntries={[`/${search}`]}>
      <PeoplePage />
    </MemoryRouter>,
    { wrapper: queryWrapper() }
  );

describe('Definições → Pessoas', () => {
  it('sem filtro mostra só as fichas ativas', async () => {
    open();
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    expect(screen.queryByText('Rui')).toBeNull();
  });

  it('numa função entram também as fichas inativas e quem a tem como adicional', async () => {
    open('?funcao=Mec%C3%A2nico');
    expect(await screen.findByText('Mecânico é função adicional')).toBeInTheDocument();
    expect(screen.getByText('Eva')).toBeInTheDocument();
    expect(screen.getByText('Rui')).toBeInTheDocument();
    expect(screen.getByText('Ficha inativa')).toBeInTheDocument();
    expect(screen.getByText('3 pessoas')).toBeInTheDocument();
  });

  it('mudar a função pergunta sempre e só grava depois de confirmar', async () => {
    open();
    const select = await screen.findByRole('combobox', { name: 'Função de Ana' });
    await within(select).findByRole('option', { name: 'Gestor TVDE' });
    await userEvent.selectOptions(select, 'Gestor TVDE');
    expect(await screen.findByText('Mudar Ana para Gestor TVDE?')).toBeInTheDocument();
    expect(h.update).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Mudar função' }));
    await waitFor(() =>
      expect(h.update).toHaveBeenCalledWith('e-ana', {
        position: 'Gestor TVDE',
        department: 'TVDE',
      })
    );
  }, 15_000);
});
