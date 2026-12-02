import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeeActionsMenu } from '../EmployeeActionsMenu';
import type { EmployeeRecord } from '../EmployeeGeneralTab';

const ANA = {
  id: 'e1',
  name: 'Ana Silva',
  email: 'ana@exemplo.pt',
  company_id: 'c1',
  user_id: 'u1',
  is_active: true,
  companies: { name: 'Acme Lda' },
} as unknown as EmployeeRecord;

const perms = vi.hoisted(() => ({
  allowed: new Set<string>(),
  asked: [] as Array<[string, string]>,
}));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    canExecuteTopicFor: (_module: string, topic: string, employeeId: string) => {
      perms.asked.push([topic, employeeId]);
      return perms.allowed.has(topic);
    },
  }),
}));

const move = vi.hoisted(() => ({ offer: true }));
vi.mock('../../../hooks/useCompanyMembership', () => ({
  useMoveAccess: () => ({ canOfferMove: () => move.offer }),
}));

const profile = vi.hoisted(() => ({ toggleStatus: vi.fn(), resendInvite: vi.fn() }));
vi.mock('../../../hooks/useEmployeeProfileActions', () => ({
  useEmployeeProfileActions: () => ({
    toggleStatus: profile.toggleStatus,
    resendInvite: profile.resendInvite,
    isToggling: false,
    isResending: false,
    invitePassword: null,
    clearInvite: vi.fn(),
  }),
}));

vi.mock('@/components/admin/EmployeeAvisoDialog', () => ({ default: () => null }));
vi.mock('@/components/admin/ChangeEmployeePasswordDialog', () => ({ default: () => null }));
vi.mock('@/components/admin/ResendInviteSuccessDialog', () => ({ default: () => null }));
vi.mock('../../employees/MoveEmployeesDialog', () => ({ MoveEmployeesDialog: () => null }));

const open = async (employee: EmployeeRecord = ANA) => {
  render(<EmployeeActionsMenu employee={employee} onChanged={vi.fn()} />);
  await userEvent.click(screen.getByRole('button', { name: 'Mais ações' }));
};

const items = () => screen.getAllByRole('menuitem').map(item => item.textContent?.trim());

describe('EmployeeActionsMenu', () => {
  beforeEach(() => {
    perms.allowed = new Set(['notifications', 'reset_password', 'edit']);
    perms.asked = [];
    move.offer = true;
    profile.toggleStatus.mockClear();
  });

  it('mostra todas as ações a quem pode tudo', async () => {
    await open();
    expect(items()).toEqual([
      'Avisos',
      'Definir nova senha',
      'Re-enviar convite',
      'Mover para empresa…',
      'Desativar colaborador',
    ]);
  });

  it('um colaborador inativo oferece «Ativar» e não oferece mover', async () => {
    await open({ ...ANA, is_active: false });
    expect(items()).toEqual([
      'Avisos',
      'Definir nova senha',
      'Re-enviar convite',
      'Ativar colaborador',
    ]);
  });

  it('só mostra as ações permitidas', async () => {
    perms.allowed = new Set(['notifications']);
    await open();
    expect(items()).toEqual(['Avisos']);
  });

  it('sem nenhuma ação permitida, o botão «Mais ações» nem aparece (não abre um menu vazio)', () => {
    perms.allowed = new Set();
    render(<EmployeeActionsMenu employee={ANA} onChanged={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument();
  });

  it('sem outra empresa para onde mover, não oferece «Mover»', async () => {
    move.offer = false;
    await open();
    expect(items()).not.toContain('Mover para empresa…');
  });

  it('pede as permissões pelo id da ficha (alcance de equipa)', async () => {
    await open();
    expect(perms.asked.length).toBeGreaterThan(0);
    expect(new Set(perms.asked.map(([, id]) => id))).toEqual(new Set(['e1']));
  });

  it('desativar chama a ação do colaborador', async () => {
    await open();
    await userEvent.click(screen.getByRole('menuitem', { name: /Desativar colaborador/ }));
    expect(profile.toggleStatus).toHaveBeenCalledTimes(1);
  });
});
