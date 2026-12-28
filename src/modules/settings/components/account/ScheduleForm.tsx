import React from 'react';
import { cn } from '@/lib/utils';
import type { WorkSchedule } from '@/modules/timeclock/services/scheduleService';
import { WEEK_DAYS } from '../../lib/scheduleGrid';
import { FIELD } from '../../lib/styles';
import { Field } from '../dialogs';

interface ScheduleFormProps {
  schedule: WorkSchedule;
  onChange: (patch: Partial<WorkSchedule>) => void;
}

const TIMES = [
  { key: 'startTime', label: 'Entrada' },
  { key: 'lunchStart', label: 'Início do almoço' },
  { key: 'lunchEnd', label: 'Fim do almoço' },
  { key: 'endTime', label: 'Saída' },
] as const;

/** Dias de trabalho, entrada, almoço e saída. */
export const ScheduleForm: React.FC<ScheduleFormProps> = ({ schedule, onChange }) => {
  const hasLunch = Boolean(schedule.lunchStart);
  const toggleDay = (day: number) =>
    onChange({
      days: schedule.days.includes(day)
        ? schedule.days.filter(other => other !== day)
        : [...schedule.days, day].sort((a, b) => a - b),
    });

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Dias de trabalho" className="flex flex-wrap gap-2">
        {WEEK_DAYS.map(({ day, short, name }) => {
          const on = schedule.days.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              aria-label={name}
              onClick={() => toggleDay(day)}
              className={cn(
                'h-9 min-w-12 rounded-lg border px-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rz-primary',
                on
                  ? 'border-rz-primary bg-rz-primary-soft font-semibold text-rz-ink'
                  : 'border-rz-line text-rz-muted hover:bg-rz-ink/5'
              )}
            >
              {short}
            </button>
          );
        })}
      </div>
      <div className="grid max-w-[640px] grid-cols-2 gap-4 sm:grid-cols-4">
        {TIMES.filter(({ key }) => hasLunch || !key.startsWith('lunch')).map(({ key, label }) => (
          <Field key={key} label={label} htmlFor={`schedule-${key}`}>
            <input
              id={`schedule-${key}`}
              type="time"
              value={schedule[key] ?? ''}
              onChange={event => onChange({ [key]: event.target.value })}
              className={FIELD}
            />
          </Field>
        ))}
      </div>
      <label className="flex min-h-9 w-fit cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={hasLunch}
          onChange={event =>
            onChange(
              event.target.checked
                ? { lunchStart: '13:00', lunchEnd: '14:00' }
                : { lunchStart: null, lunchEnd: null }
            )
          }
          className="h-4 w-4 accent-violet-600"
        />
        Pausa para almoço
      </label>
    </div>
  );
};
