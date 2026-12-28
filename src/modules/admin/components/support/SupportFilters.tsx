import React from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { QUEUES, type MainQueue } from './supportQueues';
import { RzSelect } from '@/modules/workspace/components/RzSelect';
import {
  isTicketSort,
  NO_SYSTEM,
  SORT_OPTIONS,
  type QueueFilter,
  type TicketSort,
} from '../../lib/supportTickets';

interface SupportFiltersProps {
  queue: QueueFilter;
  onQueue: (queue: MainQueue) => void;
  counts: Record<MainQueue, number>;
  search: string;
  onSearch: (value: string) => void;
  priority: string;
  onPriority: (value: string) => void;
  departmentId: string;
  onDepartment: (value: string) => void;
  departments: { id: string; name: string }[];
  companyId: string;
  onCompany: (value: string) => void;
  /** Empresas com tickets (o filtro só aparece com mais de uma). */
  companies: { id: string; name: string }[];
  systemId: string;
  onSystem: (value: string) => void;
  /** Sistemas das equipas em vista (o filtro só aparece se houver). */
  systems: { id: string; name: string; is_active: boolean }[];
  sort: TicketSort;
  onSort: (value: TicketSort) => void;
}

const SELECT =
  'h-9 w-full min-w-0 rounded-full last:odd:col-span-2 bg-rz-canvas px-3 text-[12.5px] font-semibold text-rz-ink outline-none ring-1 ring-transparent focus:ring-rz-primary/40';

/**
 * Pesquisa, filas e filtros da lista de tickets. As filas aqui só aparecem em ecrãs estreitos:
 * em largos ficam na barra lateral (SupportSidebar).
 */
export const SupportFilters: React.FC<SupportFiltersProps> = props => (
  <div className="space-y-2.5 border-b border-rz-line p-3">
    <label className="flex h-10 items-center gap-2 rounded-full bg-rz-canvas px-4 text-rz-muted ring-1 ring-transparent focus-within:bg-white focus-within:ring-rz-primary/40">
      <Search className="h-4 w-4 shrink-0" />
      <input
        type="search"
        value={props.search}
        onChange={event => props.onSearch(event.target.value)}
        placeholder="Procurar por assunto, colaborador, texto…"
        className="w-full bg-transparent text-[13.5px] text-rz-ink outline-none placeholder:text-rz-muted"
      />
    </label>
    <div className="scrollbar-hide flex gap-1 overflow-x-auto xl:hidden">
      {QUEUES.map(queue => (
        <button
          key={queue.key}
          type="button"
          aria-pressed={props.queue === queue.key}
          onClick={() => props.onQueue(queue.key)}
          className={cn(
            'shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-semibold',
            props.queue === queue.key
              ? 'bg-rz-ink text-white'
              : 'bg-rz-canvas text-rz-muted hover:text-rz-ink'
          )}
        >
          {queue.label} <span className="opacity-70">{props.counts[queue.key]}</span>
        </button>
      ))}
    </div>
    <div className="grid grid-cols-2 gap-2">
      <RzSelect
        value={props.priority}
        onChange={props.onPriority}
        ariaLabel="Prioridade"
        className={SELECT}
        options={[
          { value: 'all', label: 'Todas as prioridades' },
          { value: 'urgent', label: 'Urgente', dot: 'bg-red-500' },
          { value: 'high', label: 'Alta', dot: 'bg-orange-500' },
          { value: 'medium', label: 'Média', dot: 'bg-amber-400' },
          { value: 'low', label: 'Baixa', dot: 'bg-slate-400' },
        ]}
      />
      {props.departments.length > 1 && (
        <RzSelect
          value={props.departmentId}
          onChange={props.onDepartment}
          ariaLabel="Departamento"
          className={SELECT}
          options={[
            { value: 'all', label: 'Todos os departamentos' },
            ...props.departments.map(dept => ({ value: dept.id, label: dept.name })),
          ]}
        />
      )}
      {props.companies.length > 1 && (
        <RzSelect
          value={props.companyId}
          onChange={props.onCompany}
          ariaLabel="Empresa"
          className={SELECT}
          options={[
            { value: 'all', label: 'Todas as empresas' },
            ...props.companies.map(company => ({ value: company.id, label: company.name })),
          ]}
        />
      )}
      {props.systems.length > 0 && (
        <RzSelect
          value={props.systemId}
          onChange={props.onSystem}
          ariaLabel="Sistema"
          className={SELECT}
          options={[
            { value: 'all', label: 'Todos os sistemas' },
            ...props.systems.map(system => ({
              value: system.id,
              label: system.is_active ? system.name : `${system.name} (desativado)`,
            })),
            { value: NO_SYSTEM, label: 'Sem sistema' },
          ]}
        />
      )}
      <RzSelect
        value={props.sort}
        onChange={value => isTicketSort(value) && props.onSort(value)}
        ariaLabel="Ordenar por"
        className={SELECT}
        options={SORT_OPTIONS}
      />
    </div>
  </div>
);
