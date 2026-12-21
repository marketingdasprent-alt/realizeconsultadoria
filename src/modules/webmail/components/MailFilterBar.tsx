import React from 'react';
import { Check, ChevronDown, Settings2, Tag, X } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { labelStyle } from '../lib/labelColors';
import { LIST_FILTERS, isFiltering, type ListFilter, type ListFilterKey } from '../lib/listFilter';
import { ACCOUNT_DOTS, accountName } from '../lib/mailFormat';
import type { LabelFilter, MailAccount, MailLabel } from '../types';

/** Marcadores que se podem escolher na lista (os das caixas à vista). */
export interface FilterBarLabels {
  groups: { account: MailAccount; labels: MailLabel[] }[];
  selected: LabelFilter | null;
  /** Quantos emails tem cada marcador (id → número). */
  counts?: Record<string, number>;
  onPick: (filter: LabelFilter | null) => void;
  /** Abre os marcadores nas definições da caixa. */
  onManage?: (accountId: string) => void;
}

interface MailFilterBarProps {
  filter: ListFilter;
  onToggle: (key: ListFilterKey) => void;
  onClear: () => void;
  /** Filtros que não se podem ligar aqui (ex.: "Lidos" na pasta "Não lidos"). */
  disabled?: readonly ListFilterKey[];
  labels?: FilterBarLabels;
}

const CHIP =
  'inline-flex h-8 shrink-0 items-center rounded-full px-2 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rz-primary/40';

/** Botão "Marcador": escolhe um marcador para ver só os emails com ele. */
const LabelChip: React.FC<FilterBarLabels> = ({ groups, selected, counts, onPick, onManage }) => {
  const current = selected
    ? groups
        .find(group => group.account.id === selected.accountId)
        ?.labels.find(label => label.id === selected.labelId)
    : undefined;
  const several = groups.length > 1;
  const manageFor = selected?.accountId ?? groups[0]?.account.id;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={current ? `Marcador: ${current.name}` : 'Marcador'}
        title={current ? `Só emails com «${current.name}»` : 'Ver só os emails de um marcador'}
        className={cn(
          CHIP,
          'max-w-[11rem] gap-1',
          selected ? 'bg-rz-ink text-white' : 'bg-rz-canvas text-rz-muted hover:text-rz-ink'
        )}
      >
        {current ? (
          <span
            className={cn('h-2.5 w-2.5 shrink-0 rounded-full', labelStyle(current.color).dot)}
          />
        ) : (
          <Tag className="h-3.5 w-3.5 shrink-0" />
        )}
        <span className="truncate">{current?.name ?? 'Marcador'}</span>
        <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="rz-scroll max-h-[60vh] w-60 overflow-y-auto">
        {selected && (
          <>
            <DropdownMenuItem onSelect={() => onPick(null)}>
              <X className="mr-2 h-4 w-4" /> Mostrar todos os emails
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {groups.map(({ account, labels }) => (
          <React.Fragment key={account.id}>
            {several && (
              <DropdownMenuLabel className="flex items-center gap-2 text-[12px] text-rz-muted">
                <span
                  className={cn('h-2 w-2 shrink-0 rounded-full', ACCOUNT_DOTS[account.color])}
                />
                <span className="truncate">{accountName(account)}</span>
              </DropdownMenuLabel>
            )}
            {labels.map(label => {
              const active = selected?.labelId === label.id;
              return (
                <DropdownMenuItem
                  key={label.id}
                  onSelect={() =>
                    onPick(active ? null : { accountId: account.id, labelId: label.id })
                  }
                  className="gap-2"
                >
                  <span
                    className={cn('h-3 w-3 shrink-0 rounded-full', labelStyle(label.color).dot)}
                  />
                  <span className="min-w-0 flex-1 truncate">{label.name}</span>
                  {!!counts?.[label.id] && (
                    <span className="text-[11.5px] tabular-nums text-rz-muted">
                      {counts[label.id]}
                    </span>
                  )}
                  {active && <Check className="h-4 w-4 shrink-0 text-rz-primary" />}
                </DropdownMenuItem>
              );
            })}
          </React.Fragment>
        ))}
        {onManage && manageFor && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onManage(manageFor)} className="font-semibold">
              <Settings2 className="mr-2 h-4 w-4" /> Gerir marcadores…
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/**
 * Filtros da lista, como no Gmail: Todos, Não lidos, Com estrela, Com anexos e o Marcador.
 * "Todos" limpa; os outros ligam-se e desligam-se e combinam-se entre si. Os botões têm texto
 * curto para caberem inteiros na lista estreita (a partir de 340 px); se mesmo assim faltar
 * espaço, a linha rola na horizontal com margem no fim, para o último botão aparecer inteiro.
 */
export const MailFilterBar: React.FC<MailFilterBarProps> = ({
  filter,
  onToggle,
  onClear,
  disabled = [],
  labels,
}) => {
  const filtering = isFiltering(filter) || !!labels?.selected;
  const showLabels = !!labels && (!!labels.selected || labels.groups.some(g => g.labels.length));
  return (
    <div
      role="group"
      aria-label="Filtrar emails"
      className="rz-scroll -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        onClick={onClear}
        aria-pressed={!filtering}
        className={cn(
          CHIP,
          !filtering ? 'bg-rz-ink text-white' : 'bg-rz-canvas text-rz-muted hover:text-rz-ink'
        )}
      >
        Todos
      </button>
      {LIST_FILTERS.map(item => {
        const on = filter.has(item.key);
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onToggle(item.key)}
            disabled={disabled.includes(item.key)}
            aria-pressed={on}
            aria-label={item.label}
            title={
              disabled.includes(item.key)
                ? `${item.label}: esta pasta já é só de não lidos`
                : item.label
            }
            className={cn(
              CHIP,
              on ? 'bg-rz-ink text-white' : 'bg-rz-canvas text-rz-muted hover:text-rz-ink',
              'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-rz-muted'
            )}
          >
            {item.short}
          </button>
        );
      })}
      {showLabels && labels && <LabelChip {...labels} />}
    </div>
  );
};
