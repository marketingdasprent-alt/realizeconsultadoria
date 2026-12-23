import { supabase } from '@/integrations/supabase/client';
import {
  contractWeekdayMinutes,
  DEFAULT_HOUR_BANK,
  parseAbsenceRules,
  type BankAbsence,
  employeeStartDate,
  type HourBankSettings,
} from '../lib/hourBank';

/** Regras do banco de horas (uma só linha) e as ausências aprovadas que entram no saldo. */
export const hourBankService = {
  getSettings: async (): Promise<{ data: HourBankSettings; error: unknown }> => {
    const { data, error } = await supabase
      .from('time_clock_settings')
      .select('daily_minutes, workdays, absence_rules, starts_on')
      .maybeSingle();
    if (!data) return { data: DEFAULT_HOUR_BANK, error };
    return {
      data: {
        dailyMinutes: data.daily_minutes,
        workdays: data.workdays ?? DEFAULT_HOUR_BANK.workdays,
        absenceRules: parseAbsenceRules(data.absence_rules),
        startsOn: data.starts_on ?? null,
      },
      error,
    };
  },

  /** Só admins (a BD recusa aos outros). */
  saveSettings: async (settings: HourBankSettings) => {
    const { data: auth } = await supabase.auth.getSession();
    const { error } = await supabase
      .from('time_clock_settings')
      .update({
        daily_minutes: settings.dailyMinutes,
        workdays: settings.workdays,
        absence_rules: settings.absenceRules,
        ...(settings.startsOn ? { starts_on: settings.startsOn } : {}),
        updated_by: auth.session?.user.id ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', true);
    return { error };
  },

  /** Ausências aprovadas (ou aprovadas em parte) que tocam o intervalo; uma pessoa ou todas. */
  getAbsences: async (from: string, to: string, employeeId: string | null) => {
    let query = supabase
      .from('absences')
      .select(
        'employee_id, absence_type, status, start_date, end_date, absence_periods(start_date, end_date, status, period_type, start_time, end_time)'
      )
      .in('status', ['approved', 'partially_approved'])
      .lte('start_date', to)
      .gte('end_date', from);
    if (employeeId) query = query.eq('employee_id', employeeId);
    const { data, error } = await query;
    return { data: (data ?? []) as unknown as BankAbsence[], error };
  },

  /** Primeiro dia do ponto de cada pessoa (admissão, ou criação da ficha); uma pessoa ou todas. */
  getStarts: async (employeeId: string | null) => {
    let query = supabase.from('employees').select('id, hire_date, created_at');
    if (employeeId) query = query.eq('id', employeeId);
    const { data, error } = await query.range(0, 4999);
    const starts: Record<string, string> = {};
    for (const row of data ?? []) {
      const start = employeeStartDate(row.hire_date, row.created_at);
      if (start) starts[row.id] = start;
    }
    return { data: starts, error };
  },

  /**
   * Minutos do contrato de segunda a domingo de quem tem horas por dia da semana (part-time com
   * dias diferentes); uma pessoa ou todas. Quem não está no mapa usa as regras gerais.
   */
  getWeekdayMinutes: async (employeeId: string | null) => {
    let query = supabase
      .from('employees')
      .select('id, contract_weekday_hours')
      .not('contract_weekday_hours', 'is', null);
    if (employeeId) query = query.eq('id', employeeId);
    const { data, error } = await query.range(0, 4999);
    const weekdays: Record<string, number[]> = {};
    for (const row of data ?? []) {
      const minutes = contractWeekdayMinutes(row.contract_weekday_hours);
      if (minutes) weekdays[row.id] = minutes;
    }
    return { data: weekdays, error };
  },
};
