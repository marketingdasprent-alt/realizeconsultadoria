import { Controller, useWatch, type Control } from 'react-hook-form';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { parseDailyHours, WEEKDAY_HOURS_SEPARATOR } from '@/lib/schemas';

const DAYS = [
  { short: 'Seg', name: 'segunda-feira' },
  { short: 'Ter', name: 'terça-feira' },
  { short: 'Qua', name: 'quarta-feira' },
  { short: 'Qui', name: 'quinta-feira' },
  { short: 'Sex', name: 'sexta-feira' },
  { short: 'Sáb', name: 'sábado' },
  { short: 'Dom', name: 'domingo' },
] as const;

/** Texto do formulário ("4;8;4;4;4;0;0") → as 7 caixas. */
const splitWeek = (value: string) => {
  const parts = value.split(WEEKDAY_HOURS_SEPARATOR);
  return DAYS.map((_, i) => parts[i] ?? '');
};

/** Ao ligar: as horas por dia de segunda a sexta e folga ao fim de semana. */
const defaultWeek = (daily: string | undefined) => {
  const hours = parseDailyHours(daily);
  const workday = Number.isFinite(hours) && hours > 0 ? String(hours) : '8';
  return [workday, workday, workday, workday, workday, '0', '0'].join(WEEKDAY_HOURS_SEPARATOR);
};

interface ContractWeekdayHoursFieldProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<any>;
  error?: string;
}

/**
 * Part-time com dias diferentes (ex.: 4h à segunda e 8h à terça): horas do contrato de segunda
 * a domingo. Desligado = todos os dias de trabalho valem as horas por dia.
 */
export const ContractWeekdayHoursField = ({ control, error }: ContractWeekdayHoursFieldProps) => {
  const daily = useWatch({ control, name: 'contract_daily_hours' }) as string | undefined;
  return (
    <Controller
      control={control}
      name="contract_weekday_hours"
      render={({ field }) => {
        const value = (field.value as string | null | undefined) ?? '';
        const on = value.trim() !== '';
        const hours = splitWeek(value);
        const setDay = (index: number, text: string) => {
          const next = [...hours];
          next[index] = text.replace(/[^\d.,]/g, '').slice(0, 5);
          field.onChange(next.join(WEEKDAY_HOURS_SEPARATOR));
        };
        return (
          <div className="space-y-2 md:col-span-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="emp-weekday-hours"
                checked={on}
                onCheckedChange={checked => field.onChange(checked ? defaultWeek(daily) : '')}
              />
              <label
                htmlFor="emp-weekday-hours"
                className="cursor-pointer text-[13px] font-semibold text-rz-ink"
              >
                Horas diferentes em cada dia da semana
              </label>
            </div>
            {on && (
              <div className="grid grid-cols-7 gap-2">
                {DAYS.map((day, index) => (
                  <div key={day.short}>
                    <label
                      htmlFor={`emp-weekday-hours-${index}`}
                      className="mb-1 block text-center text-xs font-semibold text-rz-muted"
                    >
                      {day.short}
                    </label>
                    <Input
                      id={`emp-weekday-hours-${index}`}
                      aria-label={`Horas de ${day.name}`}
                      inputMode="decimal"
                      maxLength={5}
                      value={hours[index]}
                      onChange={e => setDay(index, e.target.value)}
                      onBlur={field.onBlur}
                      className="px-1 text-center"
                    />
                  </div>
                ))}
              </div>
            )}
            {error ? (
              <p className="text-xs text-red-500">{error}</p>
            ) : (
              <p className="text-xs text-rz-muted">
                {on
                  ? 'Horas do contrato em cada dia (0 = folga). Contam no banco de horas e nas faltas enviadas ao PRIMAVERA.'
                  : 'Para part-time com dias diferentes, por exemplo 4h à segunda e 8h à terça.'}
              </p>
            )}
          </div>
        );
      }}
    />
  );
};
