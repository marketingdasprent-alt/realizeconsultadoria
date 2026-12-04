import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../../services/fiscalDataService', () => ({
  fiscalDataService: { getOwn: vi.fn() },
}));

import { fiscalDataService } from '../../../services/fiscalDataService';
import { ProfileFiscalCard } from '../ProfileFiscalCard';

const renderCard = (employeeId: string | null) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProfileFiscalCard employeeId={employeeId} />
    </QueryClientProvider>
  );

describe('ProfileFiscalCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra NIF, NISS e morada só para leitura (sem código nem horas)', async () => {
    vi.mocked(fiscalDataService.getOwn).mockResolvedValueOnce({
      data: {
        nif: '123456789',
        niss: '12345678901',
        address: 'Rua A, 1',
        postal_code: '1000-123',
        city: 'Lisboa',
      },
      error: null,
    });
    renderCard('e1');
    expect(await screen.findByText('123456789')).toBeInTheDocument();
    expect(screen.getByText('12345678901')).toBeInTheDocument();
    expect(screen.getByText('Rua A, 1, 1000-123 Lisboa')).toBeInTheDocument();
    expect(fiscalDataService.getOwn).toHaveBeenCalledWith('e1');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText(/PRIMAVERA|Horas/)).toBeNull();
  });

  it('campos vazios aparecem como "Por preencher"', async () => {
    vi.mocked(fiscalDataService.getOwn).mockResolvedValueOnce({
      data: { nif: null, niss: null, address: null, postal_code: null, city: null },
      error: null,
    });
    renderCard('e1');
    expect(await screen.findAllByText('Por preencher')).toHaveLength(3);
  });

  it('sem ficha de colaborador não mostra nada', () => {
    const { container } = renderCard(null);
    expect(container).toBeEmptyDOMElement();
    expect(fiscalDataService.getOwn).not.toHaveBeenCalled();
  });
});
