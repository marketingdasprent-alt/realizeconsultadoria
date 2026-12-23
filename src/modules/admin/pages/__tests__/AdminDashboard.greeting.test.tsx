import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from '@/modules/workspace/context/workspaceContext';

const h = vi.hoisted(() => ({
  user: { email: 'socialgaldinothi@realize.pt', user_metadata: {} as Record<string, unknown> },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/components/admin/AdminPageHeader', () => ({
  AdminPageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock('@/components/admin/CompanyScopeNotice', () => ({ CompanyScopeNotice: () => null }));
vi.mock('../../components/DashboardStats', () => ({ DashboardStats: () => null }));
vi.mock('../../components/AbsentTodayCard', () => ({ AbsentTodayCard: () => null }));
vi.mock('../../hooks/useDashboardOverview', () => ({
  useDashboardOverview: () => ({ data: undefined }),
}));

import AdminDashboard from '../AdminDashboard';
import { greetingName } from '../../lib/greetingName';

const workspace = (name: string) =>
  ({
    user: { name },
    basePath: '/colaborador',
    isPreview: false,
    onLogout: () => undefined,
    onChangePassword: () => undefined,
  }) as unknown as WorkspaceContextValue;

describe('greetingName', () => {
  it('usa o primeiro nome da ficha de colaborador', () => {
    expect(greetingName('Thiago Sousa', 'Outro Nome', 'socialgaldinothi@realize.pt')).toBe(
      'Thiago'
    );
  });

  it('sem ficha, usa o nome da conta', () => {
    expect(greetingName(undefined, '  Ana Maria ', 'ana.m@realize.pt')).toBe('Ana');
  });

  it('ficha sem nome e conta sem nome em texto: cai no email', () => {
    expect(greetingName('   ', 42, 'joao.silva@realize.pt')).toBe('Joao');
  });

  it('sem nada, fica vazio', () => {
    expect(greetingName(undefined, undefined, undefined)).toBe('');
  });
});

describe('AdminDashboard', () => {
  it('cumprimenta com o nome da ficha e não com o início do email', () => {
    render(
      <WorkspaceContext.Provider value={workspace('Thiago Sousa')}>
        <AdminDashboard />
      </WorkspaceContext.Provider>
    );
    const title = screen.getByRole('heading').textContent ?? '';
    expect(title).toMatch(/, Thiago$/);
    expect(title).not.toMatch(/Socialgaldinothi/);
  });

  it('no painel só de admin (sem ficha) continua a usar o email', () => {
    render(<AdminDashboard />);
    expect(screen.getByRole('heading').textContent).toMatch(/, Socialgaldinothi$/);
  });
});
