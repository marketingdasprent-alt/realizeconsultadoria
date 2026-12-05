import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

// Colunas novas de employees (docs/primavera-campos-admissao.md), ainda fora dos tipos gerados.
const untyped = supabase as unknown as SupabaseClient;

const COLUMNS =
  'sexo, estado_civil, dependentes, titular_unico, incapacidade_pct, naturalidade, cc_validade, passaporte_numero, passaporte_validade, carta_conducao_numero, carta_conducao_categorias, carta_conducao_validade, habilitacoes';

interface Admission {
  sexo: string;
  estado_civil: string;
  dependentes: string;
  titular_unico: boolean;
  incapacidade_pct: string;
  naturalidade: string;
  cc_validade: string;
  passaporte_numero: string;
  passaporte_validade: string;
  carta_conducao_numero: string;
  carta_conducao_categorias: string;
  carta_conducao_validade: string;
  habilitacoes: string;
}

const EMPTY: Admission = {
  sexo: '',
  estado_civil: '',
  dependentes: '',
  titular_unico: false,
  incapacidade_pct: '',
  naturalidade: '',
  cc_validade: '',
  passaporte_numero: '',
  passaporte_validade: '',
  carta_conducao_numero: '',
  carta_conducao_categorias: '',
  carta_conducao_validade: '',
  habilitacoes: '',
};

const NONE = '__none__';

const ESTADO_CIVIL: { value: string; label: string }[] = [
  { value: 'solteiro', label: 'Solteiro(a)' },
  { value: 'casado', label: 'Casado(a)' },
  { value: 'uniao_facto', label: 'União de facto' },
  { value: 'divorciado', label: 'Divorciado(a)' },
  { value: 'separado', label: 'Separado(a)' },
  { value: 'viuvo', label: 'Viúvo(a)' },
];

const fromRow = (row: Record<string, unknown> | null): Admission => {
  if (!row) return EMPTY;
  const text = (key: string) => (row[key] == null ? '' : String(row[key]));
  return {
    sexo: text('sexo'),
    estado_civil: text('estado_civil'),
    dependentes: text('dependentes'),
    titular_unico: row.titular_unico === true,
    incapacidade_pct: text('incapacidade_pct'),
    naturalidade: text('naturalidade'),
    cc_validade: text('cc_validade').slice(0, 10),
    passaporte_numero: text('passaporte_numero'),
    passaporte_validade: text('passaporte_validade').slice(0, 10),
    carta_conducao_numero: text('carta_conducao_numero'),
    carta_conducao_categorias: text('carta_conducao_categorias'),
    carta_conducao_validade: text('carta_conducao_validade').slice(0, 10),
    habilitacoes: text('habilitacoes'),
  };
};

/** Validação local; devolve as mensagens por campo (o servidor volta a validar). */
const validate = (v: Admission): Partial<Record<keyof Admission, string>> => {
  const errors: Partial<Record<keyof Admission, string>> = {};
  if (v.dependentes !== '') {
    const n = Number(v.dependentes);
    if (!Number.isInteger(n) || n < 0 || n > 20) errors.dependentes = 'Entre 0 e 20.';
  }
  if (v.incapacidade_pct !== '') {
    const n = Number(v.incapacidade_pct.replace(',', '.'));
    if (Number.isNaN(n) || n < 0 || n > 100) errors.incapacidade_pct = 'Entre 0 e 100.';
  }
  return errors;
};

const toRow = (v: Admission) => {
  const textOrNull = (s: string) => (s.trim() ? s.trim() : null);
  return {
    sexo: v.sexo || null,
    estado_civil: v.estado_civil || null,
    dependentes: v.dependentes === '' ? null : Number(v.dependentes),
    titular_unico: v.titular_unico,
    incapacidade_pct:
      v.incapacidade_pct === '' ? null : Number(v.incapacidade_pct.replace(',', '.')),
    naturalidade: textOrNull(v.naturalidade),
    cc_validade: v.cc_validade || null,
    passaporte_numero: textOrNull(v.passaporte_numero),
    passaporte_validade: v.passaporte_validade || null,
    carta_conducao_numero: textOrNull(v.carta_conducao_numero),
    carta_conducao_categorias: textOrNull(v.carta_conducao_categorias),
    carta_conducao_validade: v.carta_conducao_validade || null,
    habilitacoes: textOrNull(v.habilitacoes),
  };
};

const Field = ({
  id,
  label,
  error,
  children,
  className,
}: {
  id?: string;
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <div className={className}>
    <Label htmlFor={id} className="mb-1 block text-sm font-medium">
      {label}
    </Label>
    {children}
    {error && (
      <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
        {error}
      </p>
    )}
  </div>
);

export interface EmployeeAdmission {
  form: Admission;
  set: <K extends keyof Admission>(field: K, value: Admission[K]) => void;
  errors: Partial<Record<keyof Admission, string>>;
  dirty: boolean;
  canEdit: boolean;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  /** Grava se houver alterações; devolve false (e avisa) se falhar. */
  save: () => Promise<boolean>;
}

/**
 * Dados da ficha de admissão que o PRIMAVERA usa (sexo, estado civil, IRS, documentos,
 * habilitações). Gravam com o «Guardar alterações» da ficha; os campos aparecem nos grupos de
 * «Dados pessoais» com `EmployeeAdmissionFields`.
 */
export const useEmployeeAdmission = (employeeId: string | null): EmployeeAdmission => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const permissions = useAdminPermissions();
  const canEdit = !!employeeId && permissions.canExecuteTopicFor('employees', 'edit', employeeId);
  const key = ['admin', 'employee-admission', employeeId];

  const data = useQuery({
    queryKey: key,
    enabled: !!employeeId,
    queryFn: async () => {
      const { data: row, error } = await untyped
        .from('employees')
        .select(COLUMNS)
        .eq('id', employeeId as string)
        .maybeSingle();
      if (error) throw error;
      return fromRow(row as Record<string, unknown> | null);
    },
  });

  const [form, setForm] = useState<Admission>(EMPTY);
  useEffect(() => {
    if (data.data) setForm(data.data);
  }, [data.data]);

  const errors = useMemo(() => validate(form), [form]);
  const dirty = !!data.data && JSON.stringify(form) !== JSON.stringify(data.data);
  const set = <K extends keyof Admission>(field: K, value: Admission[K]) =>
    setForm(prev => ({ ...prev, [field]: value }));

  const save = async () => {
    if (!employeeId || !dirty) return true;
    if (Object.keys(errors).length) return false;
    const { error } = await untyped.from('employees').update(toRow(form)).eq('id', employeeId);
    if (error) {
      toast({
        title: 'Não foi possível guardar os dados de admissão',
        description:
          error.code === '23514'
            ? 'Há um valor que não é aceite. Reveja os campos.'
            : error.code === '42501'
              ? 'Sem permissão para alterar esta ficha.'
              : error.message,
        variant: 'destructive',
      });
      return false;
    }
    await queryClient.invalidateQueries({ queryKey: key });
    return true;
  };

  return {
    form,
    set,
    errors,
    dirty,
    canEdit,
    isLoading: !!employeeId && data.isLoading,
    isError: data.isError,
    refetch: () => void data.refetch(),
    save,
  };
};

/** Que campos mostrar: identificação, documentos ou IRS (cada um no seu grupo da ficha). */
export type AdmissionPart = 'identity' | 'documents' | 'irs';

export const EmployeeAdmissionFields = ({
  admission,
  part,
  employeeId,
}: {
  admission: EmployeeAdmission;
  part: AdmissionPart;
  employeeId: string;
}) => {
  const { form, set, errors } = admission;

  if (admission.isLoading) {
    return <Loader2 className="h-5 w-5 animate-spin text-rz-primary" aria-label="A carregar" />;
  }
  if (admission.isError) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-rose-700">
        <span>Não foi possível carregar os dados de admissão.</span>
        <button type="button" onClick={admission.refetch} className="font-semibold underline">
          Tentar outra vez
        </button>
      </div>
    );
  }

  const id = (name: string) => `adm-${name}-${employeeId}`;

  return (
    <fieldset disabled={!admission.canEdit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {part === 'identity' && (
        <>
          <Field id={id('sexo')} label="Sexo">
            <Select value={form.sexo || NONE} onValueChange={v => set('sexo', v === NONE ? '' : v)}>
              <SelectTrigger id={id('sexo')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Por preencher</SelectItem>
                <SelectItem value="M">Masculino</SelectItem>
                <SelectItem value="F">Feminino</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field id={id('ec')} label="Estado civil">
            <Select
              value={form.estado_civil || NONE}
              onValueChange={v => set('estado_civil', v === NONE ? '' : v)}
            >
              <SelectTrigger id={id('ec')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Por preencher</SelectItem>
                {ESTADO_CIVIL.map(o => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id={id('nat')} label="Naturalidade">
            <Input
              id={id('nat')}
              maxLength={100}
              value={form.naturalidade}
              onChange={e => set('naturalidade', e.target.value)}
            />
          </Field>
          <Field id={id('hab')} label="Habilitações literárias">
            <Input
              id={id('hab')}
              maxLength={100}
              placeholder="ex.: 12.º ano, Licenciatura"
              value={form.habilitacoes}
              onChange={e => set('habilitacoes', e.target.value)}
            />
          </Field>
        </>
      )}
      {part === 'documents' && (
        <>
          <Field id={id('ccv')} label="Validade do Cartão de Cidadão">
            <Input
              id={id('ccv')}
              type="date"
              value={form.cc_validade}
              onChange={e => set('cc_validade', e.target.value)}
            />
          </Field>
          <div className="hidden md:block" aria-hidden />
          <Field id={id('pas')} label="N.º do passaporte">
            <Input
              id={id('pas')}
              maxLength={30}
              value={form.passaporte_numero}
              onChange={e => set('passaporte_numero', e.target.value)}
            />
          </Field>
          <Field id={id('pasv')} label="Validade do passaporte">
            <Input
              id={id('pasv')}
              type="date"
              value={form.passaporte_validade}
              onChange={e => set('passaporte_validade', e.target.value)}
            />
          </Field>
          <Field id={id('cc')} label="N.º da carta de condução">
            <Input
              id={id('cc')}
              maxLength={30}
              value={form.carta_conducao_numero}
              onChange={e => set('carta_conducao_numero', e.target.value)}
            />
          </Field>
          <Field id={id('ccat')} label="Categorias da carta">
            <Input
              id={id('ccat')}
              maxLength={50}
              placeholder="ex.: B, C"
              value={form.carta_conducao_categorias}
              onChange={e => set('carta_conducao_categorias', e.target.value)}
            />
          </Field>
          <Field id={id('ccval')} label="Validade da carta de condução">
            <Input
              id={id('ccval')}
              type="date"
              value={form.carta_conducao_validade}
              onChange={e => set('carta_conducao_validade', e.target.value)}
            />
          </Field>
        </>
      )}
      {part === 'irs' && (
        <>
          <Field id={id('dep')} label="N.º de dependentes (IRS)" error={errors.dependentes}>
            <Input
              id={id('dep')}
              inputMode="numeric"
              value={form.dependentes}
              onChange={e => set('dependentes', e.target.value.replace(/\D/g, '').slice(0, 2))}
            />
          </Field>
          <Field id={id('inc')} label="Grau de incapacidade (%)" error={errors.incapacidade_pct}>
            <Input
              id={id('inc')}
              inputMode="decimal"
              value={form.incapacidade_pct}
              onChange={e => set('incapacidade_pct', e.target.value.slice(0, 6))}
            />
          </Field>
          <div className="flex items-center gap-3 md:col-span-2">
            <Switch
              id={id('tit')}
              checked={form.titular_unico}
              onCheckedChange={v => set('titular_unico', v)}
            />
            <Label htmlFor={id('tit')} className="cursor-pointer font-normal">
              Único titular de rendimentos (IRS)
            </Label>
          </div>
        </>
      )}
    </fieldset>
  );
};
