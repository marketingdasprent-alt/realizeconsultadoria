import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkScheduleCard } from '../WorkScheduleCard';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  save: vi.fn(),
}));

vi.mock('@/modules/workspace/context/workspaceContext', () => ({
  useWorkspace: () => ({ user: { userId: 'user-1' }, isPreview: false }),
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('../../../services/scheduleService', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../services/scheduleService')>()),
  scheduleService: { get: mocks.get, save: mocks.save },
}));

describe('WorkScheduleCard', () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.save.mockReset().mockResolvedValue({ error: null });
  });

  it('explica os avisos de 5 minutos antes e depois, sem tolerância nem botão para desligar', async () => {
    mocks.get.mockResolvedValue(null);
    render(<WorkScheduleCard />);

    expect(
      screen.getByText(/avisa-o 5 minutos antes e 5 minutos depois de cada hora/)
    ).toBeInTheDocument();
    await screen.findByDisplayValue('09:00');
    expect(screen.queryByText('Avisar se não picar até')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('quem ainda não guardou horário vê o horário base (seg a sex, 9h-13h e 14h-18h)', async () => {
    mocks.get.mockResolvedValue(null);
    render(<WorkScheduleCard />);

    expect(await screen.findByDisplayValue('09:00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('18:00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('13:00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('14:00')).toBeInTheDocument();
    for (const day of ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'])
      expect(screen.getByRole('button', { name: day })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Sáb' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('guarda o horário sem tolerância', async () => {
    mocks.get.mockResolvedValue({
      days: [1, 2, 3, 4, 5],
      startTime: '08:00',
      endTime: '17:00',
      lunchStart: '13:20',
      lunchEnd: '14:20',
    });
    render(<WorkScheduleCard />);
    await screen.findByDisplayValue('08:00');

    fireEvent.click(screen.getByRole('button', { name: /Guardar horário/ }));

    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save).toHaveBeenCalledWith('user-1', {
      days: [1, 2, 3, 4, 5],
      startTime: '08:00',
      endTime: '17:00',
      lunchStart: '13:20',
      lunchEnd: '14:20',
    });
  });
});
