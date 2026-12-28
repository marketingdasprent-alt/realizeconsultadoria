import type { WorkSchedule } from '@/modules/timeclock/services/scheduleService';

export const WEEK_DAYS = [
  { day: 1, short: 'Seg', name: 'Segunda' },
  { day: 2, short: 'Ter', name: 'Terça' },
  { day: 3, short: 'Qua', name: 'Quarta' },
  { day: 4, short: 'Qui', name: 'Quinta' },
  { day: 5, short: 'Sex', name: 'Sexta' },
  { day: 6, short: 'Sáb', name: 'Sábado' },
  { day: 7, short: 'Dom', name: 'Domingo' },
] as const;

export interface ScheduleBlock {
  start: string;
  end: string;
  /** Posição e altura na grelha, em percentagem. */
  top: number;
  height: number;
}

const minutes = (time: string): number => {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
};

/** Horas a mostrar e os blocos de trabalho de um dia (dois, se houver pausa para almoço). */
export const scheduleGrid = ({ startTime, endTime, lunchStart, lunchEnd }: WorkSchedule) => {
  const spans =
    lunchStart && lunchEnd
      ? [
          [startTime, lunchStart],
          [lunchEnd, endTime],
        ]
      : [[startTime, endTime]];
  const valid = spans.filter(([start, end]) => start && end && minutes(end) > minutes(start));
  if (valid.length === 0) return { hours: [] as number[], blocks: [] as ScheduleBlock[] };

  const first = Math.max(0, Math.floor(minutes(valid[0][0]) / 60) - 1);
  const last = Math.min(24, Math.ceil(minutes(valid[valid.length - 1][1]) / 60) + 1);
  const total = (last - first) * 60;
  return {
    hours: Array.from({ length: last - first }, (_, index) => first + index),
    blocks: valid.map(([start, end]) => ({
      start,
      end,
      top: ((minutes(start) - first * 60) / total) * 100,
      height: ((minutes(end) - minutes(start)) / total) * 100,
    })),
  };
};
