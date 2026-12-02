import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmployeeRecord } from '../../employee/EmployeeGeneralTab';
import { PersonHeader } from '../PersonHeader';

const ANA = {
  id: 'e1',
  user_id: 'u1',
  name: 'Ana Silva',
  email: 'ana@exemplo.pt',
  phone: null,
  position: 'Contabilista',
  department: 'Financeiro',
  company_id: 'c1',
  is_active: true,
  companies: { name: 'Acme Lda' },
} as unknown as EmployeeRecord;

const world = vi.hoisted(() => ({
  self: 'eu',
  directory: new Set<string>(['u1']),
  directoryLoading: false,
  online: true,
  openChat: vi.fn(),
}));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ user: { userId: world.self } }),
}));
vi.mock('@/modules/social/hooks/useDirectory', () => ({
  useDirectory: () => ({
    byId: new Map([...world.directory].map(id => [id, { userId: id }])),
    isLoading: world.directoryLoading,
  }),
}));
vi.mock('@/modules/messenger/context/useMessengerApi', () => ({
  useOptionalMessenger: () => ({ isOnline: () => world.online }),
}));
vi.mock('@/modules/social/hooks/useOpenChat', () => ({ useOpenChat: () => world.openChat }));
vi.mock('@/modules/social/hooks/useAppreciations', () => ({
  useAppreciations: () => ({ send: vi.fn() }),
}));
vi.mock('@/modules/social/components/SendAppreciationDialog', () => ({
  SendAppreciationDialog: ({ open }: { open: boolean }) =>
    open ? <div>diálogo de apreciação</div> : null,
}));
vi.mock('../../../hooks/useEmployeeAvatars', () => ({ useEmployeeAvatars: () => () => null }));
vi.mock('@/modules/workspace/components/UserAvatar', () => ({ UserAvatar: () => null }));
vi.mock('../../employee/EmployeeActionsMenu', () => ({
  EmployeeActionsMenu: () => <button type="button">Mais ações</button>,
}));

const renderHeader = (employee: EmployeeRecord = ANA) =>
  render(<PersonHeader employee={employee} onChanged={vi.fn()} />);

describe('PersonHeader', () => {
  beforeEach(() => {
    world.self = 'eu';
    world.directory = new Set(['u1']);
    world.directoryLoading = false;
    world.online = true;
    world.openChat.mockClear();
  });

  it('colega ativo do diretório: nome, Mensagem, Apreciar e o menu de ações', () => {
    renderHeader();
    expect(screen.getByRole('heading', { name: 'Ana Silva' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mensagem/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Apreciar/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mais ações' })).toBeInTheDocument();
    expect(screen.queryByText('Inativo')).toBeNull();
    expect(screen.queryByText('Sem conta')).toBeNull();
  });

  it('Mensagem abre a conversa com a pessoa', async () => {
    renderHeader();
    await userEvent.click(screen.getByRole('button', { name: /Mensagem/ }));
    expect(world.openChat).toHaveBeenCalledWith('u1');
  });

  it('Apreciar abre o diálogo de apreciação', async () => {
    renderHeader();
    await userEvent.click(screen.getByRole('button', { name: /Apreciar/ }));
    expect(screen.getByText('diálogo de apreciação')).toBeInTheDocument();
  });

  it('inativo: marca «Inativo» e, fora do diretório, sem Mensagem nem Apreciar', () => {
    world.directory = new Set();
    renderHeader({ ...ANA, is_active: false });
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mensagem/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Apreciar/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Mais ações' })).toBeInTheDocument();
  });

  it('um colega desativado agora (ainda no diretório em cache) deixa de ter Mensagem e Apreciar', () => {
    renderHeader({ ...ANA, is_active: false });
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mensagem/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Apreciar/ })).toBeNull();
  });

  it('enquanto o diretório carrega, os botões esperam', () => {
    world.directoryLoading = true;
    renderHeader();
    expect(screen.queryByRole('button', { name: /Mensagem/ })).toBeNull();
  });

  it('sem conta: marca «Sem conta» e sem Mensagem nem Apreciar', () => {
    renderHeader({ ...ANA, user_id: null });
    expect(screen.getByText('Sem conta')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mensagem/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Apreciar/ })).toBeNull();
  });

  it('a própria pessoa não se envia mensagem nem se aprecia', () => {
    world.self = 'u1';
    renderHeader();
    expect(screen.queryByRole('button', { name: /Mensagem/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Apreciar/ })).toBeNull();
  });
});
