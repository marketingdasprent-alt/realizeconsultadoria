import React from 'react';
import type { WorkSchedule } from '@/modules/timeclock/services/scheduleService';
import { scheduleGrid, WEEK_DAYS } from '../../lib/scheduleGrid';

const HEAD = 'flex h-10 items-center justify-center text-[13px]';

/** A semana desenhada a partir do horário escolhido. O texto do horário já está nos campos. */
export const ScheduleWeek: React.FC<{ schedule: WorkSchedule }> = ({ schedule }) => {
  const { hours, blocks } = scheduleGrid(schedule);
  if (hours.length === 0) return null;
  const line = 100 / hours.length;
  return (
    <div
      aria-hidden
      className="mt-8 grid grid-cols-[44px_repeat(7,minmax(0,1fr))] sm:grid-cols-[48px_repeat(7,minmax(0,1fr))]"
    >
      <div>
        <div className={HEAD} />
        <div className="relative h-[440px] text-[13px] text-rz-muted">
          {hours.slice(1).map((hour, index) => (
            <span
              key={hour}
              className="absolute -translate-y-1/2 tabular-nums"
              style={{ top: `${(index + 1) * line}%` }}
            >
              {String(hour).padStart(2, '0')}:00
            </span>
          ))}
        </div>
      </div>
      {WEEK_DAYS.map(({ day, short }) => {
        const works = schedule.days.includes(day);
        return (
          <div key={day} className="min-w-0 border-l border-rz-line">
            <div className={HEAD}>{short}</div>
            <div
              className="relative h-[440px] border-t border-rz-line"
              style={{
                backgroundImage:
                  'linear-gradient(to bottom, hsl(var(--rz-line)) 1px, transparent 1px)',
                backgroundSize: `100% ${line}%`,
              }}
            >
              {works ? (
                blocks.map(block => (
                  <div
                    key={block.start}
                    className="absolute inset-x-1 overflow-hidden rounded-lg bg-rz-primary-soft px-0.5 py-1 text-[11px] leading-4 text-rz-ink max-sm:inset-x-0.5 max-sm:text-center sm:p-2 sm:text-[13px] sm:leading-5"
                    style={{ top: `${block.top}%`, height: `${block.height}%` }}
                  >
                    <span className="block tabular-nums">{block.start}</span>
                    <span className="block tabular-nums text-rz-muted">{block.end}</span>
                  </div>
                ))
              ) : (
                <span className="absolute inset-x-0 top-4 text-center text-[13px] text-rz-muted">
                  Folga
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
