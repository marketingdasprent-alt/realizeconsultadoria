import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Save } from 'lucide-react';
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
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

// employee_contracts (docs/primavera-campos-admissao.md): uma linha por colaborador, com as regras
// das Finanças (ver: o próprio, admin da empresa, permissão Financeiro, super admin; gravar: RH,
// admin da empresa, super admin). Ainda fora dos tipos gerados.
const untyped = supabase as unknown as SupabaseClient;

const NONE = '__none__';

const MODALIDADES: { value: string; label: string }[] = [
  { value: 'sem_termo', label: 'Sem termo' },
  { value: 'termo_certo', label: 'A termo certo' },
  { value: 'termo_incerto', label: 'A termo incerto' },
  { value: 'estagio', label: 'Estágio' },
  { value: 'outro', label: 'Outro' },
];

interface Contract {
  categoria_profissional: string;
  modalidade_contrato: string;
  vencimento_base: string;
  contrato_fim: string;
}

const EMPTY: Contract = {
  categoria_profissional: '',
  modalidade_contrato: '',
  vencimento_base: '',
  contrato_fim: '',
};

const fromRow = (row: Record<string, unknown> | null): Contract =>
  row
    ? {
        categoria_profissional: String(row.categoria_profissional ?? ''),
        modalidade_contrato: String(row.modalidade_contrato ?? ''),
        vencimento_base: row.vencimento_base == null ? '' : String(row.vencimento_base),
        contrato_fim: String(row.contrato_fim ?? '').slice(0, 10),
      }
    : EMPTY;

/**
 * Ficha → separador Financeiro → «Contrato»: categoria, modalidade, vencimento base e fim do
 * contrato, enviados ao PRIMAVERA. Grava com upsert por colaborador.
 */
export const EmployeeContractCard = ({ employeeId }: { employeeId: string }) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const key = ['admin', 'employee-contract', employeeId];

  const data = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data: row, error } = await untyped
        .from('employee_contracts')
        .select('categoria_profissional, modalidade_contrato, vencimento_base, contrato_fim')
        .eq('employee_id', employeeId)
        .maybeSingle();
      if (error) throw error;
      return fromRow(row as Record<string, unknown> | null);
    },
  });

  const [form, setForm] = useState<Contract>(EMPTY);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (data.data) setForm(data.data);
  }, [data.data]);

  const set = <K extends keyof Contract>(field: K, value: Contract[K]) =>
    setForm(prev => ({ ...prev, [field]: value }));

  // Aceita «1234,56», «1.234,56» e «1234.56».
  const salary = form.vencimento_base.includes(',')
    ? form.vencimento_base.replace(/\./g, '').replace(',', '.')
    : form.vencimento_base;
  const salaryError =
    form.vencimento_base !== '' && (Number.isNaN(Number(salary)) || Number(salary) < 0)
      ? 'Indique um valor igual ou maior que 0.'
      : undefined;
  const endError =
    form.modalidade_contrato === 'termo_certo' && !form.contrato_fim
      ? 'Obrigatória num contrato a termo certo.'
      : undefined;
  const dirty = !!data.data && JSON.stringify(form) !== JSON.stringify(data.data);

  const save = async () => {
    if (salaryError || endError) return;
    setSaving(true);
    const { error } = await untyped.from('employee_contracts').upsert(
      {
        employee_id: employeeId,
        categoria_profissional: form.categoria_profissional.trim() || null,
        modalidade_contrato: form.modalidade_contrato || null,
        vencimento_base: form.vencimento_base === '' ? null : Number(salary),
        contrato_fim: form.contrato_fim || null,
      },
      { onConflict: 'employee_id' }
    );
    setSaving(false);
    if (error) {
      toast({
        title: 'Não foi possível guardar o contrato',
        description:
          error.code === '42501'
            ? 'Só o RH, o admin da empresa ou um super admin podem alterar o contrato.'
            : error.code === '23514'
              ? 'Há um valor que não é aceite. Reveja os campos.'
              : error.message,
        variant: 'destructive',
      });
      return;
    }
    toast({ title: 'Contrato guardado' });
    await queryClient.invalidateQueries({ queryKey: key });
  };

  const id = (name: string) => `ctr-${name}-${employeeId}`;

  return (
    <section className="rounded-[24px] bg-white p-4 shadow-rz-soft ring-1 ring-rz-line sm:p-5">
      <header className="mb-3 px-1">
        <h3 className="text-[15.5px] font-extrabold">Contrato</h3>
        <p className="text-[12.5px] text-rz-muted">
          Enviado ao PRIMAVERA na importação e ao atualizar.
        </p>
      </header>
      {data.isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-rz-primary" aria-label="A carregar" />
      ) : data.isError ? (
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-rose-700">
          <span>Não foi possível carregar o contrato.</span>
          <button
            type="button"
            onClick={() => void data.refetch()}
            className="font-semibold underline"
          >
            Tentar outra vez
          </button>
        </div>
      ) : (
        <fieldset disabled={saving} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor={id('cat')} className="mb-1 block text-sm font-medium">
                Categoria profissional
              </Label>
              <Input
                id={id('cat')}
                maxLength={100}
                value={form.categoria_profissional}
                onChange={e => set('categoria_profissional', e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={id('mod')} className="mb-1 block text-sm font-medium">
                Modalidade do contrato
              </Label>
              <Select
                value={form.modalidade_contrato || NONE}
                onValueChange={v => set('modalidade_contrato', v === NONE ? '' : v)}
              >
                <SelectTrigger id={id('mod')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Por preencher</SelectItem>
                  {MODALIDADES.map(o => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={id('venc')} className="mb-1 block text-sm font-medium">
                Vencimento base mensal (€, bruto)
              </Label>
              <Input
                id={id('venc')}
                inputMode="decimal"
                value={form.vencimento_base}
                onChange={e => set('vencimento_base', e.target.value.slice(0, 12))}
              />
              {salaryError && (
                <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
                  {salaryError}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor={id('fim')} className="mb-1 block text-sm font-medium">
                Fim do contrato
                {form.modalidade_contrato === 'termo_certo' ? ' *' : ''}
              </Label>
              <Input
                id={id('fim')}
                type="date"
                value={form.contrato_fim}
                onChange={e => set('contrato_fim', e.target.value)}
              />
              {endError && (
                <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
                  {endError}
                </p>
              )}
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void save()}
              disabled={!dirty || saving || !!salaryError || !!endError}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-rz-primary px-4 text-[13px] font-bold text-white disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar contrato
            </button>
          </div>
        </fieldset>
      )}
    </section>
  );
};
