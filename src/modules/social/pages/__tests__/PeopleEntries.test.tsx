import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// O colaborador normal tem de ficar como sempre: nunca vê nem carrega o Diretório de administração.
const state = vi.hoisted(() => ({ isAdmin: false }));

vi.mock('@/modules/workspace/hooks/useIsAdmin', () => ({
  useAdminAccess: () => ({ isAdmin: state.isAdmin, isLoading: false }),
}));
vi.mock('../../components/ColleaguesDirectory', () => ({
  ColleaguesDirectory: () => <div>diretório de colegas</div>,
}));
vi.mock('../ColleagueProfilePage', () => ({
  default: () => <div>perfil de colega</div>,
}));
vi.mock('@/modules/admin/components/people/AdminPeopleDirectory', () => ({
  default: () => <div>diretório de administração</div>,
}));
vi.mock('@/modules/admin/components/people/AdminColleagueRedirect', () => ({
  default: () => <div>redireciona para a ficha</div>,
}));

import ColleagueProfileEntry from '../ColleagueProfileEntry';
import PeoplePage from '../PeoplePage';

describe('PeoplePage', () => {
  beforeEach(() => {
    state.isAdmin = false;
  });

  it('o colaborador normal vê o Diretório de colegas', () => {
    render(
      <MemoryRouter>
        <PeoplePage />
      </MemoryRouter>
    );
    expect(screen.getByText('diretório de colegas')).toBeInTheDocument();
    expect(screen.queryByText('diretório de administração')).not.toBeInTheDocument();
  });

  it('o administrador vê o Diretório de administração', async () => {
    state.isAdmin = true;
    render(
      <MemoryRouter>
        <PeoplePage />
      </MemoryRouter>
    );
    expect(await screen.findByText('diretório de administração')).toBeInTheDocument();
    expect(screen.queryByText('diretório de colegas')).not.toBeInTheDocument();
  });
});

describe('ColleagueProfileEntry', () => {
  beforeEach(() => {
    state.isAdmin = false;
  });

  const renderAt = () =>
    render(
      <MemoryRouter initialEntries={['/colaborador/pessoas/u1']}>
        <Routes>
          <Route path="/colaborador/pessoas/:userId" element={<ColleagueProfileEntry />} />
        </Routes>
      </MemoryRouter>
    );

  it('o colaborador normal vê o perfil de colega', () => {
    renderAt();
    expect(screen.getByText('perfil de colega')).toBeInTheDocument();
    expect(screen.queryByText('redireciona para a ficha')).not.toBeInTheDocument();
  });

  it('o administrador passa pelo redirecionamento para a ficha', async () => {
    state.isAdmin = true;
    renderAt();
    expect(await screen.findByText('redireciona para a ficha')).toBeInTheDocument();
    expect(screen.queryByText('perfil de colega')).not.toBeInTheDocument();
  });
});
