import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Coffee, PlayCircle } from 'lucide-react';
import { TINTS } from '@/lib/tints';
import { cn } from '@/lib/utils';
import { deriveWorkday } from '@/lib/workday';
import { useWorkday } from '../../context/useWorkday';
import { useNow } from '../../hooks/useNow';
import { getWorkdayStatusText } from './workdayStyles';

const clock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/** Uma cor lisa por estado, sempre com o texto branco legível. */
const COLORS = {
  working: TINTS.violet,
  paused: 'bg-[#8a5f06]',
  closed: TINTS.slate,
};

/** Hoje: estado da jornada, cronómetro grande, início e pausas. */
export const TodayHero: React.FC = () => {
  const { entries } = useWorkday();
  // Recalculado ao segundo (o contexto só atualiza de 30 em 30 s).
  const now = useNow(1000);
  const workday = useMemo(() => deriveWorkday(entries, now), [entries, now]);
  const workedMs = workday.workedMs;

  return (
    <section
      className={cn('rounded-[32px] p-6 text-white shadow-rz-soft md:p-8', COLORS[workday.status])}
    >
      <p className="text-sm font-semibold text-white/90 first-letter:uppercase">
        {format(new Date(), "EEEE, d 'de' MMMM", { locale: pt })}
      </p>
      <p className="mt-1 flex items-center gap-2 text-[15px] font-bold">
        <span
          className={cn(
            'h-2.5 w-2.5 rounded-full',
            workday.status === 'working' ? 'animate-pulse bg-emerald-300' : 'bg-[#fff]/70'
          )}
        />
        {getWorkdayStatusText(workday)}
      </p>
      <p className="mt-3 text-5xl font-extrabold tabular-nums tracking-tight md:text-6xl">
        {clock(workedMs)}
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-[13px] font-semibold">
        {workday.startedAt && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1.5">
            <PlayCircle className="h-4 w-4" /> Início {format(new Date(workday.startedAt), 'HH:mm')}
          </span>
        )}
        {workday.breakMs > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1.5">
            <Coffee className="h-4 w-4" /> Pausas {clock(workday.breakMs).slice(0, -3)}
          </span>
        )}
        {workday.endedAt && (
          <span className="rounded-full bg-black/15 px-3 py-1.5">
            Fim {format(new Date(workday.endedAt), 'HH:mm')}
          </span>
        )}
      </div>
    </section>
  );
};
