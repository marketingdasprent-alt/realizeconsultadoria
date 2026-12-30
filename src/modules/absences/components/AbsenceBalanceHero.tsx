import React from 'react';
import { Building2, CalendarPlus, Clock3, Sun, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDays, summarizeBalance, type BalanceSummary } from '../lib/absenceRules';
import type { AbsencesData } from '../services/absenceRequestService';

interface AbsenceBalanceHeroProps {
  data: AbsencesData;
  onNewRequest: () => void;
}

const Stat: React.FC<{
  icon: React.ElementType;
  label: string;
  value: string;
  /** Cor do mesmo pedaço no anel. */
  dot?: string;
}> = ({ icon: Icon, label, value, dot }) => (
  <div className="rounded-2xl bg-black/15 px-4 py-3">
    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-white/90">
      <Icon className="h-3.5 w-3.5" /> {label}
      {dot && <span className={cn('ml-auto h-2 w-2 rounded-full', dot)} aria-hidden />}
    </p>
    <p className="mt-0.5 text-xl font-extrabold text-white">{value}</p>
  </div>
);

const RADIUS = 42;
const LENGTH = 2 * Math.PI * RADIUS;

/** Anel do ano: utilizados e pendentes sobre o total. Os números estão escritos ao lado. */
const BalanceRing: React.FC<{ summary: BalanceSummary }> = ({ summary }) => {
  const share = (value: number) =>
    summary.total > 0 ? Math.min(1, Math.max(0, value / summary.total)) : 0;
  const used = share(summary.used);
  const pending = Math.min(share(summary.pending), 1 - used);
  const arc = (part: number, start: number) => ({
    strokeDasharray: `${part * LENGTH} ${LENGTH}`,
    strokeDashoffset: -start * LENGTH,
  });
  return (
    <svg
      viewBox="0 0 100 100"
      className="h-24 w-24 shrink-0 -rotate-90 md:h-28 md:w-28"
      aria-hidden
    >
      <g fill="none" strokeWidth="11">
        <circle cx="50" cy="50" r={RADIUS} className="stroke-white/25" />
        <circle cx="50" cy="50" r={RADIUS} className="stroke-white" style={arc(used, 0)} />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          className="stroke-amber-300"
          style={arc(pending, used)}
        />
      </g>
    </svg>
  );
};

/** Saldo de férias do ano (briefing §10: o saldo fica neste módulo, não no início). */
export const AbsenceBalanceHero: React.FC<AbsenceBalanceHeroProps> = ({ data, onNewRequest }) => {
  const year = new Date().getFullYear();
  const summary = data.balance
    ? summarizeBalance(data.balance, data.scheduledByEmployee, data.pendingVacationDays)
    : null;

  return (
    <section className="rounded-[32px] bg-emerald-700 p-6 text-white shadow-rz-soft md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          {summary && <BalanceRing summary={summary} />}
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-white/90">
              <Sun className="h-4 w-4" /> Férias {year}
            </p>
            {summary ? (
              <p className="mt-1 text-5xl font-extrabold tracking-tight">
                {formatDays(summary.available)}
                <span className="ml-2 text-lg font-semibold text-white/90">dias disponíveis</span>
              </p>
            ) : (
              <p className="mt-2 max-w-sm text-[15px] text-white/90">
                O saldo de férias ainda não foi configurado para {year}.
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onNewRequest}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-emerald-700 transition-opacity hover:opacity-90"
        >
          <CalendarPlus className="h-4 w-4" /> Novo pedido
        </button>
      </div>
      {summary && (
        <div className="mt-6 grid grid-cols-2 gap-2.5 md:grid-cols-4">
          <Stat icon={Sun} label="Utilizados" value={formatDays(summary.used)} dot="bg-[#fff]" />
          <Stat
            icon={Clock3}
            label="Pendentes"
            value={formatDays(summary.pending)}
            dot="bg-amber-300"
          />
          {summary.selfSchedulable !== null && (
            <>
              <Stat
                icon={UserRound}
                label={`Pode marcar (de ${formatDays(summary.selfSchedulable)})`}
                value={formatDays(summary.remainingSelf ?? 0)}
              />
              <Stat
                icon={Building2}
                label="Reservados pela empresa"
                value={formatDays(summary.companyReserved)}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
};
