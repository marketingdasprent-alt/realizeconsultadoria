import { describe, expect, it } from 'vitest';
import {
  contractWeekdayMinutes,
  DEFAULT_HOUR_BANK,
  effectiveStart,
  employeeStartDate,
  formatBalance,
  monthHourBank,
  type BankAbsence,
} from '../hourBank';

// Outubro 2026: dia 1 é quinta; dia 5 é feriado. Conta até dia 8 (exclusive): úteis 1, 2, 6, 7.
const base = {
  month: new Date(2026, 9, 1),
  today: new Date(2026, 9, 8, 10),
  holidays: [{ date: '2026-10-05', name: 'Implantação' }],
  settings: DEFAULT_HOUR_BANK,
};
const absence = (overrides: Partial<BankAbsence>): BankAbsence => ({
  employee_id: 'e1',
  absence_type: 'appointment',
  status: 'approved',
  start_date: '2026-10-06',
  end_date: '2026-10-06',
  absence_periods: [],
  ...overrides,
});

describe('monthHourBank', () => {
  it('sair mais cedo num dia e ficar mais tarde noutro dá saldo zero', () => {
    const worked = new Map([
      ['2026-10-01', 420], // 7h (saiu 1h mais cedo)
      ['2026-10-02', 540], // 9h (compensou)
      ['2026-10-06', 480],
      ['2026-10-07', 480],
    ]);
    const bank = monthHourBank({ ...base, workedByDay: worked, absences: [] });
    // Feriado (5) e fim de semana não contam; dia 8 (hoje) ainda não.
    expect(bank.days.map(d => d.date)).toEqual([
      '2026-10-01',
      '2026-10-02',
      '2026-10-06',
      '2026-10-07',
    ]);
    expect(bank.expected).toBe(4 * 480);
    expect(bank.balance).toBe(0);
  });

  it('dia útil sem registo nem ausência fica em falta', () => {
    const bank = monthHourBank({
      ...base,
      workedByDay: new Map([['2026-10-01', 480]]),
      absences: [],
    });
    expect(bank.balance).toBe(-3 * 480);
  });

  it('consulta de 2h justificada não fica em falta; a compensar fica', () => {
    const workedByDay = new Map([
      ['2026-10-01', 480],
      ['2026-10-02', 480],
      ['2026-10-06', 360],
      ['2026-10-07', 480],
    ]);
    const absences = [
      absence({
        absence_periods: [
          {
            start_date: '2026-10-06',
            end_date: '2026-10-06',
            status: 'approved',
            period_type: 'partial',
            start_time: '09:00:00',
            end_time: '11:00:00',
          },
        ],
      }),
    ];
    expect(monthHourBank({ ...base, workedByDay, absences }).balance).toBe(0);
    const compensate = monthHourBank({
      ...base,
      workedByDay,
      absences,
      settings: { ...DEFAULT_HOUR_BANK, absenceRules: { appointment: 'compensate' } },
    });
    expect(compensate.balance).toBe(-120);
    expect(compensate.days.find(d => d.date === '2026-10-06')?.toCompensate).toBe(120);
  });

  it('férias de dia inteiro contam o dia; pendentes não', () => {
    const vacation = absence({
      absence_type: 'vacation',
      start_date: '2026-10-01',
      end_date: '2026-10-07',
    });
    const approved = monthHourBank({ ...base, workedByDay: new Map(), absences: [vacation] });
    expect(approved.balance).toBe(0);
    const pending = monthHourBank({
      ...base,
      workedByDay: new Map(),
      absences: [{ ...vacation, status: 'pending' }],
    });
    expect(pending.balance).toBe(-4 * 480);
  });

  it('trabalho ao fim de semana é tudo a mais', () => {
    const bank = monthHourBank({
      ...base,
      today: new Date(2026, 9, 5),
      workedByDay: new Map([
        ['2026-10-01', 480],
        ['2026-10-02', 480],
        ['2026-10-03', 120],
      ]),
      absences: [],
    });
    expect(bank.balance).toBe(120);
  });
});

describe('início do banco de horas', () => {
  it('os dias antes da data de início não contam', () => {
    const bank = monthHourBank({
      ...base,
      workedByDay: new Map([['2026-10-07', 480]]),
      absences: [],
      settings: { ...DEFAULT_HOUR_BANK, startsOn: '2026-10-07' },
    });
    expect(bank.days.map(d => d.date)).toEqual(['2026-10-07']);
    expect(bank.balance).toBe(0);
  });
});

describe('início na data de admissão', () => {
  const run = (employeeStart: string | null, workedByDay = new Map<string, number>(), extra = {}) =>
    monthHourBank({ ...base, workedByDay, absences: [], employeeStart, ...extra });

  it('sem data de início mantém o comportamento atual', () => {
    expect(run(null).days).toHaveLength(4);
    expect(run('2026-09-15').balance).toBe(-4 * 480);
  });

  it('admissão a meio do mês: previsto só a partir desse dia', () => {
    const bank = run('2026-10-06');
    expect(bank.days.map(d => d.date)).toEqual(['2026-10-06', '2026-10-07']);
    expect(bank.balance).toBe(-2 * 480);
  });

  it('colaborador criado hoje, sem registos: saldo 0h00 e nenhum dia', () => {
    const bank = run('2026-10-08');
    expect(bank.days).toEqual([]);
    expect(bank.balance).toBe(0);
  });

  it('mês inteiro anterior à admissão: lista vazia', () => {
    const bank = run('2026-11-10');
    expect(bank.days).toEqual([]);
    expect(bank.expected).toBe(0);
  });

  it('dia com registo antes da admissão aparece com as horas, sem previsto', () => {
    const bank = run('2026-10-06', new Map([['2026-10-01', 300]]));
    const day = bank.days.find(d => d.date === '2026-10-01');
    expect(day).toMatchObject({ expected: 0, worked: 300, balance: 300 });
    expect(bank.balance).toBe(300 - 2 * 480);
  });

  it('feriados e ausências continuam a valer depois da admissão', () => {
    const vacation = absence({
      absence_type: 'vacation',
      start_date: '2026-10-06',
      end_date: '2026-10-06',
    });
    const bank = monthHourBank({
      ...base,
      workedByDay: new Map([['2026-10-07', 480]]),
      absences: [vacation],
      employeeStart: '2026-10-02',
    });
    // 2 (falta), 5 feriado (fora), 6 férias justificadas, 7 feito.
    expect(bank.days.map(d => d.date)).toEqual(['2026-10-02', '2026-10-06', '2026-10-07']);
    expect(bank.balance).toBe(-480);
  });

  it('o startsOn global continua a aplicar-se (vale o mais tardio)', () => {
    const settings = { ...DEFAULT_HOUR_BANK, startsOn: '2026-10-07' };
    expect(run('2026-10-02', new Map(), { settings }).days.map(d => d.date)).toEqual([
      '2026-10-07',
    ]);
    expect(run('2026-10-07', new Map(), { settings }).days).toHaveLength(1);
  });
});

describe('employeeStartDate', () => {
  it('usa a data de admissão quando existe', () => {
    expect(employeeStartDate('2026-10-06', '2026-11-20T23:30:00Z')).toBe('2026-10-06');
  });

  it('sem admissão usa o dia (local) da criação da ficha', () => {
    const created = new Date(2026, 10, 20, 9, 0).toISOString();
    expect(employeeStartDate(null, created)).toBe('2026-11-20');
  });

  it('sem nada devolve null', () => {
    expect(employeeStartDate(null, null)).toBeNull();
    expect(employeeStartDate(null, 'lixo')).toBeNull();
  });
});

describe('effectiveStart', () => {
  it('é a mais tardia entre as datas', () => {
    expect(effectiveStart('2026-10-07', '2026-10-02')).toBe('2026-10-07');
    expect(effectiveStart('2026-10-01', '2026-10-02')).toBe('2026-10-02');
    expect(effectiveStart(null, '2026-10-02')).toBe('2026-10-02');
    expect(effectiveStart(null, null)).toBeNull();
  });
});

describe('formatBalance', () => {
  it('mostra o sinal', () => {
    expect(formatBalance(80)).toBe('+1h20');
    expect(formatBalance(-45)).toBe('−0h45');
    expect(formatBalance(0)).toBe('0h00');
  });
});

describe('horas do contrato por dia da semana (part-time)', () => {
  // 4h à segunda, quarta, quinta e sexta; 8h à terça. Outubro 2026: 1 quinta, 2 sexta,
  // 5 segunda (feriado), 6 terça, 7 quarta.
  const weekdayMinutes = contractWeekdayMinutes([4, 8, 4, 4, 4, 0, 0]);

  it('converte as horas em minutos e recusa valores sem os 7 dias', () => {
    expect(weekdayMinutes).toEqual([240, 480, 240, 240, 240, 0, 0]);
    expect(contractWeekdayMinutes(null)).toBeNull();
    expect(contractWeekdayMinutes([4, 8])).toBeNull();
    expect(contractWeekdayMinutes([4, 8, 4, 4, 4, 0, -1])).toBeNull();
  });

  it('o previsto segue o dia da semana e um dia cheio fica como horas a mais', () => {
    const worked = new Map([
      ['2026-10-01', 240],
      ['2026-10-02', 480], // entrou cedo e fez o dia cheio
      ['2026-10-06', 480],
      ['2026-10-07', 240],
    ]);
    const bank = monthHourBank({ ...base, workedByDay: worked, absences: [], weekdayMinutes });
    expect(bank.days.map(d => [d.date, d.expected, d.balance])).toEqual([
      ['2026-10-01', 240, 0],
      ['2026-10-02', 240, 240],
      ['2026-10-06', 480, 0],
      ['2026-10-07', 240, 0],
    ]);
    expect(bank.balance).toBe(240);
  });

  it('uma ausência de dia inteiro vale só as horas desse dia', () => {
    const bank = monthHourBank({
      ...base,
      workedByDay: new Map(),
      absences: [
        absence({ absence_type: 'vacation', start_date: '2026-10-06', end_date: '2026-10-07' }),
      ],
      weekdayMinutes,
    });
    const byDay = new Map(bank.days.map(d => [d.date, d]));
    expect(byDay.get('2026-10-06')?.justified).toBe(480);
    expect(byDay.get('2026-10-07')?.justified).toBe(240);
  });
});
