import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  scope: { ids: null as Set<string> | null, isLoading: false },
  delete: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('../../services/employeeService', () => ({
  employeeService: { listForDirectory: mocks.list, delete: mocks.delete },
}));
vi.mock('../../context/CompanyScopeContext', () => ({
  useCompanyScope: () => mocks.scope,
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));

import { ADMIN_PEOPLE_KEY, useAdminPeople } from '../useAdminPeople';
import { useEmployeeDeletion } from '../useEmployeeDeletion';

const makeWrapper = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, Wrapper };
};

describe('useAdminPeople', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.scope = { ids: null, isLoading: false };
  });

  it('não faz pedido nenhum quando está desligado (colaborador normal)', () => {
    const { Wrapper } = makeWrapper();
    renderHook(() => useAdminPeople(false), { wrapper: Wrapper });
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it('com «Todas» pede sem limite e guarda na chave de administração', async () => {
    mocks.list.mockResolvedValue({ data: [{ id: 'e1' }], error: null });
    const { Wrapper, client } = makeWrapper();
    const { result } = renderHook(() => useAdminPeople(true), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.list).toHaveBeenCalledWith(null);
    expect(client.getQueryData([...ADMIN_PEOPLE_KEY, 'all'])).toEqual([{ id: 'e1' }]);
  });

  it('a chave nunca começa por «chat» (a cache do chat é guardada no aparelho)', () => {
    expect(ADMIN_PEOPLE_KEY[0]).toBe('admin');
  });

  it('pede só as empresas escolhidas, com a chave ordenada', async () => {
    mocks.scope = { ids: new Set(['c2', 'c1']), isLoading: false };
    mocks.list.mockResolvedValue({ data: [], error: null });
    const { Wrapper, client } = makeWrapper();
    const { result } = renderHook(() => useAdminPeople(true), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.list).toHaveBeenCalledWith(['c2', 'c1']);
    expect(client.getQueryData([...ADMIN_PEOPLE_KEY, 'c1,c2'])).toEqual([]);
  });

  it('espera pela escolha de empresa antes de pedir', () => {
    mocks.scope = { ids: null, isLoading: true };
    const { Wrapper } = makeWrapper();
    renderHook(() => useAdminPeople(true), { wrapper: Wrapper });
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it('falha com erro quando a base devolve erro', async () => {
    mocks.list.mockResolvedValue({ data: null, error: new Error('rls') });
    const { Wrapper } = makeWrapper();
    const { result } = renderHook(() => useAdminPeople(true), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useEmployeeDeletion', () => {
  beforeEach(() => vi.clearAllMocks());

  it('elimina a ficha escolhida e atualiza o Diretório de administração e o dos colegas', async () => {
    mocks.delete.mockResolvedValue({ error: null });
    const { Wrapper, client } = makeWrapper();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useEmployeeDeletion(), { wrapper: Wrapper });
    act(() => result.current.setTarget({ employeeId: 'e1', name: 'Ana' }));
    await act(async () => {
      await result.current.confirm();
    });
    expect(mocks.delete).toHaveBeenCalledWith('e1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [...ADMIN_PEOPLE_KEY] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['chat', 'directory'] });
    expect(result.current.target).toBeNull();
    expect(mocks.toast).toHaveBeenCalledWith({ title: 'Colaborador eliminado' });
  });

  it('se falha, avisa, mantém a janela e não atualiza nada', async () => {
    mocks.delete.mockResolvedValue({ error: new Error('sem permissão') });
    const { Wrapper, client } = makeWrapper();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useEmployeeDeletion(), { wrapper: Wrapper });
    act(() => result.current.setTarget({ employeeId: 'e1', name: 'Ana' }));
    await act(async () => {
      await result.current.confirm();
    });
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'destructive', description: 'sem permissão' })
    );
    expect(result.current.target).toEqual({ employeeId: 'e1', name: 'Ana' });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('se a chamada rebenta, avisa e liberta o botão (não fica a carregar)', async () => {
    mocks.delete.mockRejectedValue(new Error('rede'));
    const { Wrapper } = makeWrapper();
    const { result } = renderHook(() => useEmployeeDeletion(), { wrapper: Wrapper });
    act(() => result.current.setTarget({ employeeId: 'e1', name: 'Ana' }));
    await act(async () => {
      await result.current.confirm();
    });
    expect(result.current.isDeleting).toBe(false);
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'destructive', description: 'rede' })
    );
  });

  it('sem ficha escolhida não faz nada', async () => {
    const { Wrapper } = makeWrapper();
    const { result } = renderHook(() => useEmployeeDeletion(), { wrapper: Wrapper });
    await act(async () => {
      await result.current.confirm();
    });
    expect(mocks.delete).not.toHaveBeenCalled();
  });
});
