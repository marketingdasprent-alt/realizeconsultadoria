import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  create: vi.fn(),
  upload: vi.fn(),
  workspace: { isPreview: false, mailOnly: false },
}));

vi.mock('@/hooks/use-toast', () => ({ toast: mocks.toast }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({
    ...mocks.workspace,
    user: { userId: 'u1', employeeId: 'e1', companyId: 'c1', name: 'Ana', email: 'ana@exemplo.pt' },
  }),
}));
vi.mock('../../services/supportService', () => ({
  supportService: { create: mocks.create, uploadAttachments: mocks.upload },
}));
vi.mock('../useSupportOptions', () => ({
  useSupportOptions: () => ({
    data: {
      departments: [
        { id: 'rh', name: 'Recursos Humanos' },
        { id: 'mkt', name: 'Marketing' },
      ],
      subjects: [],
    },
    isLoading: false,
  }),
}));

import { useNewTicket } from '../useMyTickets';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

const send = async (departmentId: string) => {
  const { result } = renderHook(() => useNewTicket(true), { wrapper });
  await act(async () => {
    await result.current.create({
      departmentId,
      subject: { id: 's1', label: 'Eventos' } as never,
      message: 'Olá',
      files: [],
    });
  });
};

describe('useNewTicket: confirmação do envio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.workspace.mailOnly = false;
    mocks.create.mockResolvedValue({ id: 't1', error: null });
    mocks.upload.mockResolvedValue({ failed: [] });
  });

  it.each([
    ['mkt', 'Pedido enviado à equipa de Marketing'],
    ['rh', 'Pedido enviado à equipa de Recursos Humanos'],
    ['desconhecida', 'Pedido enviado'],
  ])('diz a equipa escolhida (%s)', async (departmentId, title) => {
    await send(departmentId);
    expect(mocks.create.mock.calls[0][0]).toMatchObject({ departmentId });
    expect(mocks.toast).toHaveBeenCalledExactlyOnceWith({ title });
  });

  it('no Realize Mail continua a dizer suporte', async () => {
    mocks.workspace.mailOnly = true;
    await send('mkt');
    expect(mocks.toast).toHaveBeenCalledExactlyOnceWith({ title: 'Pedido enviado ao suporte' });
  });
});
