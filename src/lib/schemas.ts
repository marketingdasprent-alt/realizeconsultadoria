// src/lib/schemas.ts
// Schemas de validação Zod centralizados para formulários

import * as z from 'zod';

// ─── Auth ───────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().min(1, 'Email é obrigatório').email('Email inválido'),
  password: z
    .string()
    .min(1, 'Password é obrigatória')
    .min(6, 'Password deve ter pelo menos 6 caracteres'),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password deve ter pelo menos 8 caracteres'),
    confirmPassword: z.string().min(1, 'Confirmação de password é obrigatória'),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: 'As passwords não coincidem',
    path: ['confirmPassword'],
  });

// ─── Empresa ─────────────────────────────────────────────────────────────────

const companyShape = {
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  nif: z
    .string()
    .min(9, 'NIF deve ter 9 dígitos')
    .max(9, 'NIF deve ter 9 dígitos')
    .regex(/^\d+$/, 'NIF deve conter apenas dígitos'),
  email: z.string().min(1, 'Email é obrigatório').email('Email inválido'),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  postal_code: z.string().optional().nullable(),
  country: z.string().optional().nullable().default('Portugal'),
  domain: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  is_active: z.boolean().default(true),
  /** Entidade patronal PRIMAVERA por omissão dos colaboradores ('' = nenhuma → null). */
  primavera_company: z
    .string()
    .optional()
    .nullable()
    .transform(value => value || null),
};

export const createCompanySchema = z.object(companyShape);

export const updateCompanySchema = createCompanySchema.partial();

/** Primeiro administrador (e grupo opcional) de uma empresa nova: só na criação, só super admin. */
export const newCompanyAdminSchema = z.object({
  admin_name: z.string().trim().min(2, 'Indique o nome do administrador'),
  admin_email: z.string().min(1, 'Email do administrador é obrigatório').email('Email inválido'),
  admin_password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres'),
  group_id: z.string().optional().nullable(),
  group_name: z.string().optional().nullable(),
});

/** Valor do select de grupo que significa "criar um grupo novo" (o nome vai em group_name). */
export const NEW_GROUP_VALUE = '__novo__';

export const createCompanyWithAdminSchema = z
  .object({
    ...companyShape,
    ...newCompanyAdminSchema.shape,
  })
  .superRefine((data, ctx) => {
    if (data.group_id === NEW_GROUP_VALUE && (data.group_name ?? '').trim().length < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['group_name'],
        message: 'Indique o nome do grupo novo',
      });
    }
  });

// ─── Colaborador ─────────────────────────────────────────────────────────────

/** Texto opcional ('' = vazio) que, preenchido, tem de passar a regra (iguais às CHECK da BD). */
const optionalPattern = (pattern: RegExp, message: string) =>
  z
    .string()
    .optional()
    .nullable()
    .refine(value => !value?.trim() || pattern.test(value.trim()), { message });

const optionalMax = (max: number, message: string) =>
  z
    .string()
    .optional()
    .nullable()
    .refine(value => (value?.trim().length ?? 0) <= max, { message });

/** "8", "7.5" ou "7,5" → número; texto inválido → NaN. */
export const parseDailyHours = (value: string | null | undefined): number => {
  const text = (value ?? '').trim().replace(',', '.');
  return /^\d{1,2}(\.\d{1,2})?$/.test(text) ? Number(text) : Number.NaN;
};

/** Separador das horas de segunda a domingo no formulário ("4;8;4;4;4;0;0"). */
export const WEEKDAY_HOURS_SEPARATOR = ';';

/**
 * Horas do contrato de segunda a domingo, como vêm do formulário: '' → null (todos os dias de
 * trabalho iguais); senão 7 números (NaN onde o texto não é válido; vazio = 0).
 */
export const parseWeekdayHours = (value: string | null | undefined): number[] | null => {
  const text = (value ?? '').trim();
  if (!text) return null;
  return text
    .split(WEEKDAY_HOURS_SEPARATOR)
    .map(part => (part.trim() === '' ? 0 : parseDailyHours(part)));
};

/** Dados fiscais e PRIMAVERA da ficha (integração com o PRIMAVERA RH). */
export const primaveraEmployeeFields = {
  nif: optionalPattern(/^[0-9]{9}$/, 'O NIF tem de ter 9 dígitos'),
  niss: optionalPattern(/^[0-9]{11}$/, 'O Nº de Segurança Social tem de ter 11 dígitos'),
  address: optionalMax(200, 'A morada pode ter no máximo 200 caracteres'),
  postal_code: optionalPattern(/^[0-9]{4}-[0-9]{3}$/, 'Código postal inválido (formato 0000-000)'),
  city: optionalMax(80, 'A localidade pode ter no máximo 80 caracteres'),
  /** Código da entidade patronal em primavera_companies ('' = nenhuma). */
  primavera_company: z.string().optional().nullable(),
  /** Código do colaborador no PRIMAVERA (ex.: 034); único por entidade patronal. */
  primavera_code: z.string().optional().nullable(),
  contract_daily_hours: z
    .string()
    .optional()
    .refine(value => value === undefined || value.trim() !== '', {
      message: 'Indique as horas por dia do contrato',
    })
    .refine(
      value => {
        if (value === undefined || value.trim() === '') return true;
        const hours = parseDailyHours(value);
        return hours > 0 && hours <= 12;
      },
      { message: 'As horas por dia têm de ser mais de 0 e no máximo 12' }
    ),
  /** Part-time com dias diferentes: horas de segunda a domingo ('' = todos os dias iguais). */
  contract_weekday_hours: z
    .string()
    .optional()
    .nullable()
    .superRefine((value, ctx) => {
      const hours = parseWeekdayHours(value);
      if (!hours) return;
      if (hours.length !== 7 || hours.some(h => !Number.isFinite(h)))
        ctx.addIssue({
          code: 'custom',
          message: 'Indique as horas de cada dia com números (0 nos dias de folga)',
        });
      else if (hours.some(h => h > 12))
        ctx.addIssue({ code: 'custom', message: 'Cada dia pode ter no máximo 12 horas' });
      else if (!hours.some(h => h > 0))
        ctx.addIssue({ code: 'custom', message: 'Indique horas em pelo menos um dia' });
    }),
};

const baseEmployeeFields = {
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().min(1, 'Email é obrigatório').email('Email inválido'),
  phone: z.string().optional().nullable(),
  company_id: z.string().uuid('Empresa inválida'),
  department: z.string().optional().nullable(),
  position: z.string().optional().nullable(),
  hire_date: z.string().optional().nullable(),
  nationality: z.string().optional().nullable(),
  document_number: z.string().optional().nullable(),
  iban: z.string().optional().nullable(),
  cartao_da: z.string().optional().nullable(),
  cartao_refeicao: z.string().optional().nullable(),
  safety_checkup_date: z.date().optional().nullable(),
  safety_checkup_renewal_months: z.string().optional(),
  birth_date: z.date().optional().nullable(),
  notes: z.string().optional().nullable(),
  /** Responsável direto ('' = sem responsável). */
  manager_id: z.string().optional().nullable(),
  is_active: z.boolean().default(true),
  ...primaveraEmployeeFields,
};

export const createEmployeeSchema = z
  .object({
    ...baseEmployeeFields,
    password: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
    confirmPassword: z.string().min(1, 'Confirmação de senha é obrigatória'),
    vacation_days: z.string().optional(),
    self_schedulable_days: z.string().optional(),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })
  // O ponto e o banco de horas começam na data de admissão.
  .refine(data => !!data.hire_date, {
    message: 'Data de admissão é obrigatória',
    path: ['hire_date'],
  });

export const updateEmployeeSchema = z.object(baseEmployeeFields).partial();

// ─── Ausência ─────────────────────────────────────────────────────────────────

export const createAbsenceSchema = z
  .object({
    employee_id: z.string().uuid('Colaborador inválido'),
    company_id: z.string().uuid('Empresa inválida'),
    absence_type: z.string().min(1, 'Tipo de ausência é obrigatório'),
    start_date: z.string().min(1, 'Data de início é obrigatória'),
    end_date: z.string().min(1, 'Data de fim é obrigatória'),
    notes: z.string().optional().nullable(),
  })
  .refine(data => new Date(data.end_date) >= new Date(data.start_date), {
    message: 'Data de fim deve ser posterior ou igual à data de início',
    path: ['end_date'],
  });

export const rejectAbsenceSchema = z.object({
  rejection_reason: z.string().min(10, 'Motivo de rejeição deve ter pelo menos 10 caracteres'),
});

// ─── Ticket de Suporte ───────────────────────────────────────────────────────

export const createTicketSchema = z.object({
  subject: z.string().min(5, 'Assunto deve ter pelo menos 5 caracteres'),
  message: z.string().min(10, 'Mensagem deve ter pelo menos 10 caracteres'),
  department_id: z.string().uuid('Departamento inválido'),
  employee_id: z.string().uuid('Colaborador inválido'),
  company_id: z.string().uuid('Empresa inválida'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
});

export const replyTicketSchema = z.object({
  message: z.string().min(1, 'Mensagem não pode estar vazia'),
});

// ─── Controlo de Ponto ───────────────────────────────────────────────────────

const timeClockReason = z
  .string()
  .trim()
  .min(3, 'Indique o motivo da alteração (mín. 3 caracteres)')
  .max(500, 'Motivo demasiado longo');

export const timeEntrySchema = z.object({
  employee_id: z.string().min(1, 'Selecione o colaborador'),
  /** Início do dia / Pausa / Retoma / Fim do dia. */
  action: z.enum(['start', 'pause', 'resume', 'stop']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Hora inválida'),
  notes: z.string().max(500, 'Notas demasiado longas').optional(),
  reason: timeClockReason,
});

export const timeClockReasonSchema = z.object({ reason: timeClockReason });

export const timeClockLocationSchema = z.object({
  company_id: z.string().min(1, 'Selecione a empresa'),
  name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  address: z.string().optional(),
  latitude: z.number({ error: 'Latitude inválida' }).min(-90).max(90),
  longitude: z.number({ error: 'Longitude inválida' }).min(-180).max(180),
  radius_m: z
    .number({ error: 'Raio inválido' })
    .int()
    .min(10, 'Mínimo 10 m')
    .max(2000, 'Máximo 2000 m'),
  max_accuracy_m: z
    .number({ error: 'Precisão inválida' })
    .int()
    .min(5, 'Mínimo 5 m')
    .max(5000, 'Máximo 5000 m'),
  allow_manual: z.boolean(),
  block_vpn: z.boolean(),
  /** Um IP ou CIDR por linha. */
  trusted_ips: z.string().optional(),
  is_active: z.boolean(),
});

// ─── Tipos inferidos ─────────────────────────────────────────────────────────

export type LoginInput = z.infer<typeof loginSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type NewCompanyAdminInput = z.infer<typeof newCompanyAdminSchema>;
export type CreateCompanyWithAdminInput = z.infer<typeof createCompanyWithAdminSchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type CreateAbsenceInput = z.infer<typeof createAbsenceSchema>;
export type RejectAbsenceInput = z.infer<typeof rejectAbsenceSchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type ReplyTicketInput = z.infer<typeof replyTicketSchema>;
export type TimeEntryInput = z.infer<typeof timeEntrySchema>;
export type TimeClockReasonInput = z.infer<typeof timeClockReasonSchema>;
export type TimeClockLocationInput = z.infer<typeof timeClockLocationSchema>;
