import React from 'react';
import { CheckCircle2, Loader2, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { MailboxState } from '../../lib/credentials';
import type { EmailFilters } from '../../lib/emailRows';

/** O que precisa de atenção, por ordem de urgência. */
const ATTENTION: { value: Exclude<MailboxState, 'linked'>; label: string; className: string }[] = [
  { value: 'error', label: 'com erro', className: 'text-rose-700 ring-rose-200 bg-rose-50' },
  { value: 'pending', label: 'por ligar', className: 'text-amber-800 ring-amber-200 bg-amber-50' },
  { value: 'nobody', label: 'sem pessoas', className: 'text-rz-ink ring-rz-line bg-rz-canvas' },
];

interface EmailsToolbarProps {
  filters: EmailFilters;
  counts: Record<MailboxState, number>;
  canManage: boolean;
  bulk: { running: boolean; done: number; total: number };
  onChange: (patch: Partial<EmailFilters>) => void;
  onLinkAll: () => void;
  onNew: () => void;
}

/** «Precisa de atenção» (contadores que filtram), pesquisa, tipo e ações da aba Emails. */
export const EmailsToolbar: React.FC<EmailsToolbarProps> = ({
  filters,
  counts,
  canManage,
  bulk,
  onChange,
  onLinkAll,
  onNew,
}) => {
  const attention = ATTENTION.filter(a => counts[a.value] > 0);
  return (
    <div className="space-y-3 border-b border-rz-line p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        {attention.length === 0 ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Tudo ligado
          </span>
        ) : (
          <>
            <span className="text-[13px] font-semibold text-rz-muted">Precisa de atenção:</span>
            {attention.map(a => {
              const active = filters.state === a.value;
              return (
                <button
                  key={a.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ state: active ? 'all' : a.value })}
                  className={cn(
                    'h-8 rounded-full px-3 text-[13px] font-semibold ring-1 transition-shadow',
                    a.className,
                    active && 'shadow-sm ring-2 ring-current'
                  )}
                >
                  {counts[a.value]} {a.label}
                </button>
              );
            })}
          </>
        )}
        {filters.state !== 'all' && (
          <button
            type="button"
            onClick={() => onChange({ state: 'all' })}
            className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-[12.5px] font-semibold text-rz-primary hover:underline"
          >
            <X className="h-3.5 w-3.5" aria-hidden /> Ver todos
          </button>
        )}
        {canManage && (
          <span className="ml-auto flex gap-2">
            {counts.pending > 0 && (
              <Button
                variant="outline"
                className="rounded-full"
                onClick={onLinkAll}
                disabled={bulk.running}
              >
                {bulk.running && <Loader2 className="h-4 w-4 animate-spin" />}
                {bulk.running
                  ? `A ligar ${bulk.done}/${bulk.total}…`
                  : `Ligar as ${counts.pending} por ligar`}
              </Button>
            )}
            <Button variant="gold" className="rounded-full" onClick={onNew}>
              <Plus className="h-4 w-4" /> Novo email
            </Button>
          </span>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rz-muted" />
          <Input
            type="search"
            placeholder="Pesquisar endereço ou pessoa…"
            aria-label="Pesquisar endereço ou pessoa"
            value={filters.search}
            onChange={e => onChange({ search: e.target.value })}
            className="h-9 rounded-full border-rz-line pl-9 text-[13px]"
          />
        </div>
        <Select
          value={filters.type}
          onValueChange={type => onChange({ type: type as EmailFilters['type'] })}
        >
          <SelectTrigger
            className="h-9 rounded-full border-rz-line text-[13px] sm:w-[190px]"
            aria-label="Tipo"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Pessoais e departamentais</SelectItem>
            <SelectItem value="personal">Só pessoais</SelectItem>
            <SelectItem value="department">Só departamentais</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};
