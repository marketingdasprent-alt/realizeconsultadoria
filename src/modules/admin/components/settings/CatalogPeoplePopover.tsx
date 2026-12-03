import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { ROUTES } from '@/lib/constants';
import type { CatalogKind } from '../../services/catalogService';

/** Coluna da ficha com o nome do departamento ou da função. */
const COLUMN: Record<CatalogKind, 'department' | 'position'> = {
  departments: 'department',
  job_positions: 'position',
};

interface CatalogPeoplePopoverProps {
  kind: CatalogKind;
  name: string;
  count: number;
}

/** «N pessoas» de um departamento ou função: carregar mostra quem são, com ligação à ficha. */
export const CatalogPeoplePopover = ({ kind, name, count }: CatalogPeoplePopoverProps) => {
  const [open, setOpen] = useState(false);
  const people = useQuery({
    queryKey: ['admin', 'catalog-people', kind, name],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('employees')
        .select('id, name, is_active')
        .eq(COLUMN[kind], name)
        .order('name');
      if (error) throw error;
      const main = (data ?? []).map(p => ({ ...p, extra: false }));
      if (kind !== 'job_positions') return main;
      // Quem tem a função como adicional (docs/funcoes-adicionais.md).
      const untyped = supabase as unknown as SupabaseClient;
      const pos = await untyped.from('job_positions').select('id').eq('name', name).maybeSingle();
      if (pos.error) throw pos.error;
      if (!pos.data) return main;
      const extra = await untyped
        .from('employee_extra_positions')
        .select('employees(id, name, is_active)')
        .eq('position_id', (pos.data as { id: string }).id);
      if (extra.error) throw extra.error;
      const seen = new Set(main.map(p => p.id));
      const more = (
        (extra.data ?? []) as unknown as {
          employees: { id: string; name: string; is_active: boolean } | null;
        }[]
      )
        .map(row => row.employees)
        .filter(
          (e): e is { id: string; name: string; is_active: boolean } => !!e && !seen.has(e.id)
        )
        .map(e => ({ ...e, extra: true }));
      return [...main, ...more].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    },
    enabled: open,
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="shrink-0 rounded-full bg-rz-canvas px-2 py-0.5 text-[11.5px] font-semibold text-rz-muted hover:bg-rz-primary-soft hover:text-rz-primary"
          aria-label={`Ver as ${count} ${count === 1 ? 'pessoa' : 'pessoas'} de ${name}`}
        >
          {count} {count === 1 ? 'pessoa' : 'pessoas'}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-2">
        <p className="px-2 pb-1.5 pt-1 text-[12.5px] font-semibold text-rz-muted">{name}</p>
        {people.isLoading ? (
          <Loader2 className="mx-auto my-4 h-5 w-5 animate-spin text-rz-primary" />
        ) : people.isError ? (
          <div className="flex items-center gap-2 px-2 py-2 text-[13px] text-rose-700">
            <span className="flex-1">Não foi possível carregar.</span>
            <button
              type="button"
              onClick={() => void people.refetch()}
              className="font-semibold underline"
            >
              Tentar outra vez
            </button>
          </div>
        ) : (people.data ?? []).length === 0 ? (
          <p className="px-2 py-3 text-[13px] text-rz-muted">Ninguém com este nome na ficha.</p>
        ) : (
          <ul className="rz-scroll max-h-72 overflow-y-auto">
            {(people.data ?? []).map(person => (
              <li key={person.id}>
                <Link
                  to={ROUTES.ADMIN.EMPLOYEE_EDIT.replace(':id', person.id)}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[13.5px] hover:bg-rz-canvas"
                  onClick={() => setOpen(false)}
                >
                  <span className="truncate">{person.name}</span>
                  <span className="shrink-0 text-[11.5px] text-rz-muted">
                    {[person.extra ? 'adicional' : null, person.is_active ? null : 'inativo']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
};
