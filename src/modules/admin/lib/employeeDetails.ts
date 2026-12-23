// Dados da ficha do colaborador que o ecrã envia ao guardar. A empresa só se escolhe ao criar:
// numa ficha existente muda-se com "Mover para empresa…" (rz_transfer_employee), que valida e audita.
import { parseWeekdayHours } from '@/lib/schemas';

export interface EmployeeFormValues {
  name: string;
  phone?: string | null;
  position?: string | null;
  department?: string | null;
  company_id: string;
  nationality?: string | null;
  document_number?: string | null;
  iban?: string | null;
  cartao_da?: string | null;
  cartao_refeicao?: string | null;
  safety_checkup_date?: string | null;
  safety_checkup_renewal_months?: string | null;
  birth_date?: string | null;
  hire_date?: string | null;
  notes?: string | null;
}

export type EmployeeFormMode = 'create' | 'edit';

/**
 * Os campos a gravar. Em edição `company_id` nunca vai: um UPDATE direto contornava as validações
 * e a auditoria da mudança de empresa. Ao criar, vai.
 */
export const buildEmployeeDetails = (
  data: EmployeeFormValues & {
    safety_checkup_date_iso?: string | null;
    birth_date_iso?: string | null;
  },
  mode: EmployeeFormMode
) => {
  const details = {
    name: data.name,
    phone: data.phone || null,
    position: data.position || null,
    department: data.department?.trim() || null,
    nationality: data.nationality || null,
    document_number: data.document_number || null,
    iban: data.iban || null,
    cartao_da: data.cartao_da || null,
    cartao_refeicao: data.cartao_refeicao || null,
    safety_checkup_date: data.safety_checkup_date_iso ?? null,
    safety_checkup_renewal_months: data.safety_checkup_renewal_months
      ? parseInt(data.safety_checkup_renewal_months)
      : null,
    birth_date: data.birth_date_iso ?? null,
    hire_date: data.hire_date || null,
    notes: data.notes?.trim() || null,
  };
  return mode === 'create' ? { ...details, company_id: data.company_id } : details;
};

/** Campos fiscais e PRIMAVERA da ficha (texto, como vêm do formulário). */
export interface PrimaveraFormValues {
  nif?: string | null;
  niss?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  primavera_company?: string | null;
  primavera_code?: string | null;
  contract_daily_hours?: string | null;
  /** Horas de segunda a domingo separadas por ';' ('' = todos os dias de trabalho iguais). */
  contract_weekday_hours?: string | null;
}

export const PRIMAVERA_FIELDS = [
  'nif',
  'niss',
  'address',
  'postal_code',
  'city',
  'primavera_company',
  'primavera_code',
  'contract_daily_hours',
  'contract_weekday_hours',
] as const satisfies readonly (keyof PrimaveraFormValues)[];

export type PrimaveraField = (typeof PRIMAVERA_FIELDS)[number];

export interface PrimaveraDetails {
  nif?: string | null;
  niss?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  primavera_company?: string | null;
  primavera_code?: string | null;
  contract_daily_hours?: number;
  contract_weekday_hours?: number[] | null;
}

const DEFAULT_DAILY_HOURS = 8;

/**
 * Os campos fiscais/PRIMAVERA a gravar. Em edição só vão os que o utilizador mudou
 * (`changed`): um campo que não se tocou nunca é reescrito, e um vazio só grava null se foi
 * limpo. Ao criar vão todos (vazios = null; horas por omissão = 8).
 */
export const buildPrimaveraDetails = (
  data: PrimaveraFormValues,
  mode: EmployeeFormMode,
  changed: Partial<Record<PrimaveraField, unknown>> = {}
): PrimaveraDetails => {
  const details: PrimaveraDetails = {};
  for (const field of PRIMAVERA_FIELDS) {
    if (mode === 'edit' && !changed[field]) continue;
    const text = (data[field] ?? '').trim();
    if (field === 'contract_daily_hours') {
      const hours = Number(text.replace(',', '.'));
      details.contract_daily_hours = text && Number.isFinite(hours) ? hours : DEFAULT_DAILY_HOURS;
    } else if (field === 'contract_weekday_hours') {
      // Ao criar, sem horas por dia da semana não se envia nada (a coluna fica null).
      const hours = parseWeekdayHours(text);
      if (hours && hours.length === 7 && hours.every(Number.isFinite))
        details.contract_weekday_hours = hours;
      else if (mode === 'edit') details.contract_weekday_hours = null;
    } else {
      details[field] = text || null;
    }
  }
  return details;
};

/** Código postal com a máscara 0000-000 enquanto se escreve. */
export const formatPostalCode = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 7);
  return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
};
