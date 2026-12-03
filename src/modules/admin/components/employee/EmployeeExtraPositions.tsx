import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, X } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useCatalog, usePositions } from '../../hooks/useCatalog';

// employee_extra_positions ainda não está nos tipos gerados (docs/funcoes-adicionais.md).
const untyped = supabase as unknown as SupabaseClient;

const errorText = (error: unknown) => {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === '23505') return 'Essa função já está na ficha.';
  if (e?.code === '42501') return 'Só um super admin pode mudar as funções adicionais.';
  return e?.message || 'Erro inesperado.';
};

/**
 * Ficha do colaborador → «Funções adicionais» (docs/funcoes-adicionais.md): além da função
 * principal, a pessoa pode ter outras; recebe as permissões delas e, com «A minha equipa», a
 * equipa inclui os departamentos dessas funções. Só o super admin muda; os outros só veem.
 */
export const EmployeeExtraPositions = ({
  employeeId,
  mainPosition,
}: {
  employeeId: string;
  mainPosition: string;
}) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isSuperAdmin } = useAdminPermissions();
  const positions = usePositions();
  const departments = useCatalog('departments');
  const [busy, setBusy] = useState<string | null>(null);
  const key = ['admin', 'employee-extra-positions', employeeId];

  const extras = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await untyped
        .from('employee_extra_positions')
        .select('position_id')
        .eq('employee_id', employeeId);
      if (error) throw error;
      return ((data ?? []) as { position_id: string }[]).map(row => row.position_id);
    },
  });

  const chosen = new Set(extras.data ?? []);
  const deptName = (id: string | null) =>
    departments.items.find(d => d.id === id)?.name ?? 'Sem departamento';
  const options = positions.items.filter(
    p => !chosen.has(p.id) && p.name.trim().toLowerCase() !== mainPosition.trim().toLowerCase()
  );

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'position-admin-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'catalog-people'] });
  };

  const add = async (positionId: string) => {
    setBusy(positionId);
    const { error } = await untyped
      .from('employee_extra_positions')
      .insert({ employee_id: employeeId, position_id: positionId });
    setBusy(null);
    if (error) {
      toast({
        title: 'Não foi possível acrescentar a função',
        description: errorText(error),
        variant: 'destructive',
      });
      return;
    }
    refresh();
  };

  const remove = async (positionId: string) => {
    setBusy(positionId);
    const { error } = await untyped
      .from('employee_extra_positions')
      .delete()
      .eq('employee_id', employeeId)
      .eq('position_id', positionId);
    setBusy(null);
    if (error) {
      toast({
        title: 'Não foi possível tirar a função',
        description: errorText(error),
        variant: 'destructive',
      });
      return;
    }
    refresh();
  };

  if (extras.isLoading || positions.isLoading) {
    return <Loader2 className="h-5 w-5 animate-spin text-rz-primary" />;
  }
  if (extras.isError) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-rose-700">
        <span>Não foi possível carregar as funções adicionais.</span>
        <button
          type="button"
          onClick={() => void extras.refetch()}
          className="font-semibold underline"
        >
          Tentar outra vez
        </button>
      </div>
    );
  }

  const list = positions.items.filter(p => chosen.has(p.id));

  return (
    <div className="space-y-2">
      {list.length === 0 ? (
        <p className="text-[13px] text-rz-muted">Nenhuma. Só a função principal.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {list.map(p => (
            <li
              key={p.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-rz-canvas py-1 pl-3 pr-1 text-[13px] ring-1 ring-rz-line"
            >
              <span className="font-medium">{p.name}</span>
              <span className="text-rz-muted">· {deptName(p.departmentId)}</span>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => void remove(p.id)}
                  disabled={busy === p.id}
                  className="rounded-full p-1 text-rz-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                  aria-label={`Tirar a função ${p.name}`}
                >
                  {busy === p.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {isSuperAdmin && options.length > 0 && (
        <Select value="" onValueChange={id => void add(id)} disabled={!!busy}>
          <SelectTrigger
            aria-label="Acrescentar função adicional"
            className="h-9 w-auto min-w-[220px] rounded-full text-[13px]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              <SelectValue placeholder="Acrescentar função" />
            </span>
          </SelectTrigger>
          <SelectContent>
            {options.map(p => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} · {deptName(p.departmentId)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
};
