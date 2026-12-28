import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { queryWrapper } from '@/test/queryWrapper';
import SchedulePage from '../pages/SchedulePage';

const mocks = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn(), toast: vi.fn() }));
vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ user: { userId: 'user-1' }, isPreview: false }),
}));
vi.mock('@/hooks/use-toast', () => ({ toast: mocks.toast }));
vi.mock('@/modules/timeclock/services/scheduleService', async importOriginal => ({
  ...(await importOriginal<typeof import('@/modules/timeclock/services/scheduleService')>()),
  scheduleService: { get: mocks.get, save: mocks.save },
}));

const SAVED = {
  days: [1, 2, 3, 4, 5],
  startTime: '08:00',
  endTime: '17:00',
  lunchStart: '13:20',
  lunchEnd: '14:20',
};
const open = () =>
  render(
    <MemoryRouter>
      <SchedulePage />
    </MemoryRouter>,
    { wrapper: queryWrapper() }
  );
const day = (name: RegExp) => screen.getByRole('button', { name });

describe('Definições → Horário', () => {
  beforeEach(() => {
    mocks.get.mockReset().mockResolvedValue(null);
    mocks.save.mockReset().mockResolvedValue({ error: null });
    mocks.toast.mockReset();
  });

  it('sem horário guardado, mostra o da casa e explica os avisos, sem os poder desligar', async () => {
    open();
    for (const time of ['09:00', '18:00', '13:00', '14:00'])
      expect(await screen.findByDisplayValue(time)).toBeInTheDocument();
    for (const name of [/^segunda/i, /^terça/i, /^quarta/i, /^quinta/i, /^sexta/i])
      expect(day(name)).toHaveAttribute('aria-pressed', 'true');
    expect(day(/^sábado/i)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/5 minutos antes e 5 minutos depois/)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('guarda o que está no ecrã', async () => {
    mocks.get.mockResolvedValue(SAVED);
    open();
    await screen.findByDisplayValue('08:00');
    await userEvent.click(day(/^sábado/i));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar horário' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith('user-1', { ...SAVED, days: [1, 2, 3, 4, 5, 6] })
    );
  });

  it('se não gravar, diz e mantém as alterações', async () => {
    mocks.save.mockResolvedValue({ error: new Error('rede') });
    open();
    await screen.findByDisplayValue('09:00');
    await userEvent.click(day(/^sábado/i));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar horário' }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'O horário não foi guardado' })
      )
    );
    expect(day(/^sábado/i)).toHaveAttribute('aria-pressed', 'true');
  });
});
