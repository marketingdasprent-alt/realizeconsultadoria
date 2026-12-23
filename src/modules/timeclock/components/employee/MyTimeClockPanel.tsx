import React, { useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { AlertTriangle, CalendarDays, Clock, Loader2, Scale } from 'lucide-react';
import { formatMinutes, summarizeDays, type DaySummary } from '@/lib/timeclock';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { TimeClockDayList } from './TimeClockDayList';
import { TodayHero } from './TodayHero';
import { WorkdayPanel } from './WorkdayPanel';
import { useWorkday } from '../../context/useWorkday';
import { useMyTimeClock } from '../../hooks/useMyTimeClock';
import { useHourBank } from '../../hooks/useHourBank';
import { effectiveStart, formatBalance } from '../../lib/hourBank';

/** Dia sem registos (falta ou ausência) para aparecer na lista com o saldo. */
const emptyDay = (date: string): DaySummary => ({
  date,
  entries: [],
  workedMinutes: 0,
  breakMinutes: 0,
  openSince: null,
  pausedSince: null,
  incomplete: false,
  hasFlags: false,
  hasPending: false,
});

const Stat: React.FC<{
  icon: React.ElementType;
  label: string;
  value: string;
  tone?: string;
  hint?: string;
}> = ({ icon: Icon, label, value, tone = 'text-rz-primary', hint }) => (
  <div className="rounded-[22px] bg-white p-4 ring-1 ring-rz-line" title={hint}>
    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-rz-muted">
      <Icon className={`h-4 w-4 ${tone}`} /> {label}
    </p>
    <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
  </div>
);

/** O meu ponto (briefing §8): hoje, ações da jornada e o resumo do mês. */
export const MyTimeClockPanel: React.FC = () => {
  const { user, isPreview } = useWorkspace();
  const { version, entries: todayEntries } = useWorkday();
  const month = useMyTimeClock(isPreview ? null : user.employeeId);
  const hourBank = useHourBank(new Date(), user.employeeId, !isPreview);

  // Registo novo (aqui ou no relógio da barra superior): atualiza o mês.
  const { refetch } = month;
  useEffect(() => {
    if (version > 0 && !isPreview) refetch();
  }, [version, isPreview, refetch]);

  // Mês na hora local (a versão anterior usava UTC e falhava na primeira hora do mês).
  const monthKey = format(new Date(), 'yyyy-MM');
  const days = useMemo(
    () =>
      (isPreview ? summarizeDays(todayEntries) : month.days).filter(d =>
        d.date.startsWith(monthKey)
      ),
    [isPreview, todayEntries, month.days, monthKey]
  );
  const minutes = days.reduce((sum, d) => sum + d.workedMinutes, 0);
  const worked = days.filter(d => d.workedMinutes > 0).length;
  const incomplete = days.filter(d => d.incomplete).length;
  // Saldo até ontem: horas feitas + ausências justificadas − previstas.
  const { bankFor, startFor, weekdaysFor } = hourBank;
  const startsOn = hourBank.settings.startsOn;
  const employeeStart = startFor(user.employeeId);
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  // O global só conta a partir do dia seguinte; o da pessoa conta desde o próprio dia (saldo 0h00).
  const started =
    (!startsOn || startsOn < todayKey) && (!employeeStart || employeeStart <= todayKey);
  const bankStart = effectiveStart(startsOn, employeeStart);
  // Part-time com dias diferentes: o previsto segue o horário do contrato, não as horas gerais.
  const ownSchedule = !!weekdaysFor(user.employeeId);
  const bank = useMemo(
    () => (isPreview ? null : bankFor(user.employeeId, days)),
    [isPreview, bankFor, user.employeeId, days]
  );
  const bankByDay = useMemo(() => new Map(bank?.days.map(d => [d.date, d])), [bank]);
  // Dias sem registos mas com saldo (faltas, ausências) também aparecem na lista.
  const listDays = useMemo(() => {
    const known = new Set(days.map(d => d.date));
    const missing = (bank?.days ?? []).filter(d => !known.has(d.date)).map(d => emptyDay(d.date));
    return [...days, ...missing].sort((a, b) => b.date.localeCompare(a.date));
  }, [days, bank]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div className="space-y-4">
        <TodayHero />
        <section className="rounded-[28px] bg-white p-3 shadow-rz-soft ring-1 ring-rz-line sm:p-4">
          <WorkdayPanel />
        </section>
      </div>

      <section className="min-w-0 space-y-4" aria-label="Este mês">
        <h2 className="text-lg font-bold capitalize">
          {format(new Date(), 'MMMM yyyy', { locale: pt })}
        </h2>
        <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
          <Stat icon={Clock} label="Horas" value={formatMinutes(minutes)} />
          <Stat
            icon={CalendarDays}
            label="Dias com registo"
            value={String(worked)}
            tone="text-sky-500"
          />
          <Stat
            icon={Scale}
            label="Saldo do mês"
            value={bank && started ? formatBalance(bank.balance) : '—'}
            tone={bank && bank.balance < 0 ? 'text-rose-500' : 'text-emerald-500'}
            hint={
              !started && bankStart
                ? `O banco de horas começa a ${format(new Date(`${bankStart}T12:00:00`), "d 'de' MMMM", { locale: pt })}.`
                : bank
                  ? `Até ontem: ${formatMinutes(bank.worked)} feitas + ${formatMinutes(bank.justified)} de ausências justificadas, de ${formatMinutes(bank.expected)} previstas (${ownSchedule ? 'pelo horário do seu contrato' : `${formatMinutes(hourBank.settings.dailyMinutes)} por dia`}).`
                  : undefined
            }
          />
          <Stat
            icon={AlertTriangle}
            label="Incompletos"
            value={String(incomplete)}
            tone={incomplete ? 'text-amber-500' : 'text-rz-muted'}
          />
        </div>
        {month.error && <p className="text-sm text-rose-600">{month.error}</p>}
        {month.isLoading && !isPreview ? (
          <Loader2 className="mx-auto mt-8 h-6 w-6 animate-spin text-rz-primary" />
        ) : (
          <TimeClockDayList
            days={listDays}
            bank={bankByDay}
            emptyMessage="Ainda sem registos este mês."
          />
        )}
      </section>
    </div>
  );
};
