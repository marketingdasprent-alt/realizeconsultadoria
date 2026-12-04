import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../services/primaveraSyncService', async importOriginal => {
  const actual = await importOriginal<typeof import('../../services/primaveraSyncService')>();
  return {
    ...actual,
    primaveraSyncService: { list: vi.fn(), countPending: vi.fn(), markTreated: vi.fn() },
  };
});
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));

import { primaveraSyncService } from '../../services/primaveraSyncService';
import PrimaveraPendingPage from '../PrimaveraPendingPage';

const ITEMS = [
  {
    id: 1,
    employeeName: 'Ana Silva',
    workDate: '2026-11-03',
    tipo: 'dia',
    estado: 'pendente_rh' as const,
    mensagem: 'Mês já processado',
    tratado: false,
    tratadoEm: null,
  },
  {
    id: 2,
    employeeName: 'Rui Costa',
    workDate: null,
    tipo: 'colaborador',
    estado: 'erro' as const,
    mensagem: 'Sem entidade patronal ou código PRIMAVERA',
    tratado: false,
    tratadoEm: null,
  },
];

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/admin/primavera-pendentes']}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <PrimaveraPendingPage />
      </QueryClientProvider>
    </MemoryRouter>
  );

describe('PrimaveraPendingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(primaveraSyncService.list).mockResolvedValue({ data: ITEMS, error: null });
  });

  it('mostra a ajuda, as colunas e as linhas (dia em dd/mm/aaaa, vazio no tipo colaborador)', async () => {
    renderPage();
    expect(await screen.findByText('Ana Silva')).toBeInTheDocument();
    expect(screen.getByText(/o Realize mudou depois de o RH processar o mês/)).toBeInTheDocument();
    for (const col of ['Colaborador', 'Dia', 'Situação', 'Mensagem'])
      expect(screen.getByRole('columnheader', { name: col })).toBeInTheDocument();
    expect(screen.getByText('03/11/2026')).toBeInTheDocument();
    expect(screen.getByText('Pendente RH')).toBeInTheDocument();
    expect(screen.getByText('Erro')).toBeInTheDocument();
    const rui = screen.getByText('Rui Costa').closest('tr') as HTMLElement;
    expect(rui.querySelectorAll('td')[1].textContent).toBe('');
    expect(primaveraSyncService.list).toHaveBeenCalledWith({
      showTreated: false,
      showOk: false,
      companyIds: null,
    });
  });

  it('os filtros pedem os tratados e os certos', async () => {
    renderPage();
    await screen.findByText('Ana Silva');
    fireEvent.click(screen.getByLabelText('Mostrar tratados'));
    fireEvent.click(screen.getByLabelText('Mostrar também os que estão certos (ok)'));
    await waitFor(() =>
      expect(primaveraSyncService.list).toHaveBeenLastCalledWith({
        showTreated: true,
        showOk: true,
        companyIds: null,
      })
    );
  });

  it('«Marcar como tratado» marca a linha e volta a ler', async () => {
    vi.mocked(primaveraSyncService.markTreated).mockResolvedValueOnce({ error: null });
    renderPage();
    await screen.findByText('Ana Silva');
    const calls = vi.mocked(primaveraSyncService.list).mock.calls.length;
    await act(async () => {
      fireEvent.click(screen.getAllByText('Marcar como tratado')[0]);
    });
    await waitFor(() => expect(primaveraSyncService.markTreated).toHaveBeenCalledWith(1));
    await waitFor(() =>
      expect(vi.mocked(primaveraSyncService.list).mock.calls.length).toBeGreaterThan(calls)
    );
  });

  it('sem pendentes mostra que está tudo certo', async () => {
    vi.mocked(primaveraSyncService.list).mockResolvedValue({ data: [], error: null });
    renderPage();
    expect(
      await screen.findByText('Nada pendente. Está tudo certo no PRIMAVERA.')
    ).toBeInTheDocument();
  });
});
