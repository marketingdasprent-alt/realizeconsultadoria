import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { WorkspaceUser } from '../../../context/workspaceContext';
import { ProfileHeader } from '../ProfileHeader';

const avatar = vi.hoisted(() => ({ props: null as null | { src?: string | null } }));
vi.mock('../../UserAvatar', () => ({
  UserAvatar: (props: { src?: string | null }) => {
    avatar.props = props;
    return null;
  },
}));
vi.mock('../AvatarUploadButton', () => ({ AvatarUploadButton: () => null }));

const USER: WorkspaceUser = {
  userId: 'u1',
  employeeId: 'e1',
  companyId: 'c1',
  name: 'Ana Silva',
  email: 'ana@exemplo.pt',
  position: 'Contabilista',
  department: 'Financeiro',
  companyName: 'Acme Lda',
  phone: null,
  hireDate: null,
};

describe('ProfileHeader (perfil de colega)', () => {
  it('com os dois tratamentos mostra Mensagem e Apreciar, como hoje', () => {
    render(<ProfileHeader user={USER} isOwn={false} onMessage={vi.fn()} onAppreciate={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Mensagem/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Apreciar/ })).toBeInTheDocument();
  });

  it('sem tratamento, o botão não aparece', () => {
    render(<ProfileHeader user={USER} isOwn={false} onMessage={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Mensagem/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Apreciar/ })).toBeNull();
  });

  it('sem marcas, o nome é só o título; com marcas, aparecem ao lado', () => {
    const { rerender } = render(
      <ProfileHeader user={USER} isOwn={false} onMessage={vi.fn()} onAppreciate={vi.fn()} />
    );
    expect(screen.getByRole('heading', { name: 'Ana Silva' })).toBeInTheDocument();
    expect(screen.queryByText('Inativo')).toBeNull();
    rerender(<ProfileHeader user={USER} isOwn={false} badges={['Inativo', 'Sem conta']} />);
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.getByText('Sem conta')).toBeInTheDocument();
  });

  it('passa a fotografia já conhecida ao avatar', () => {
    render(<ProfileHeader user={USER} isOwn={false} avatarSrc="https://x/ana.png" />);
    expect(avatar.props?.src).toBe('https://x/ana.png');
  });

  it('mostra o menu extra no fim das ações', () => {
    render(
      <ProfileHeader user={USER} isOwn={false} menu={<button type="button">Mais ações</button>} />
    );
    expect(screen.getByRole('button', { name: 'Mais ações' })).toBeInTheDocument();
  });

  it('o próprio perfil continua a mostrar «Editar perfil»', () => {
    render(<ProfileHeader user={USER} isOwn />);
    expect(screen.getByRole('button', { name: /Editar perfil/ })).toBeDisabled();
  });
});
