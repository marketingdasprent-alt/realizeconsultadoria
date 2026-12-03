import { ChevronRight, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AddForm } from './teamShared';
import { functionsLabel } from './teamText';
import { UNASSIGNED } from './filterTeam';
import type { CatalogItem } from '../../../services/catalogService';

interface DepartmentListProps {
  departments: CatalogItem[];
  countOf: (departmentId: string) => number;
  unassignedCount: number;
  selectedId: string | null;
  onSelect: (departmentId: string) => void;
  isSearching: boolean;
  addPending: boolean;
  onAdd: (name: string) => Promise<boolean>;
}

const itemClass = (active: boolean) =>
  cn(
    'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left transition-colors',
    active ? 'bg-rz-primary-soft text-rz-primary' : 'hover:bg-rz-canvas'
  );

/** Coluna da esquerda: os departamentos, com quantas funções têm, e «Novo departamento». */
export const DepartmentList: React.FC<DepartmentListProps> = ({
  departments,
  countOf,
  unassignedCount,
  selectedId,
  onSelect,
  isSearching,
  addPending,
  onAdd,
}) => (
  <nav aria-label="Departamentos" className="flex min-w-0 flex-col gap-3">
    <ul className="space-y-0.5">
      {departments.map(department => {
        const active = department.id === selectedId;
        const count = countOf(department.id);
        return (
          <li key={department.id}>
            <button
              type="button"
              onClick={() => onSelect(department.id)}
              aria-current={active ? 'true' : undefined}
              className={itemClass(active)}
            >
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">
                {department.name}
              </span>
              <span className="shrink-0 text-[12px] font-medium text-rz-muted">
                {functionsLabel(count)}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-rz-muted md:hidden" aria-hidden />
            </button>
          </li>
        );
      })}
      {unassignedCount > 0 && (
        <li>
          <button
            type="button"
            onClick={() => onSelect(UNASSIGNED)}
            aria-current={selectedId === UNASSIGNED ? 'true' : undefined}
            className={cn(
              itemClass(selectedId === UNASSIGNED),
              selectedId !== UNASSIGNED && 'text-amber-800'
            )}
          >
            <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">
              Sem departamento
            </span>
            <span className="shrink-0 text-[12px] font-medium">
              {functionsLabel(unassignedCount)}
            </span>
          </button>
        </li>
      )}
    </ul>
    {departments.length === 0 && isSearching && (
      <p className="px-3 text-[12.5px] text-rz-muted">
        Nenhum departamento ou função com esse nome.
      </p>
    )}
    <AddForm
      compact
      placeholder="Novo departamento"
      label="Nome do novo departamento"
      isPending={addPending}
      onAdd={onAdd}
    />
  </nav>
);
