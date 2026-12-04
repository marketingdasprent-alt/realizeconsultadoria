import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PrimaveraSyncItem, PrimaveraSyncState } from '../../services/primaveraSyncService';

const STATE_LABEL: Record<PrimaveraSyncState, string> = {
  pendente_rh: 'Pendente RH',
  erro: 'Erro',
  ok: 'Certo',
};

const STATE_CLASS: Record<PrimaveraSyncState, string> = {
  pendente_rh: 'bg-amber-100 text-amber-800',
  erro: 'bg-rose-100 text-rose-700',
  ok: 'bg-emerald-100 text-emerald-700',
};

/** aaaa-mm-dd → dd/mm/aaaa (sem passar por Date, para não mudar de dia com o fuso). */
export const formatDay = (value: string | null): string => {
  if (!value) return '';
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
};

interface PrimaveraPendingTableProps {
  items: PrimaveraSyncItem[];
  markingId: number | null;
  onMarkTreated: (item: PrimaveraSyncItem) => void;
}

export const PrimaveraPendingTable: React.FC<PrimaveraPendingTableProps> = ({
  items,
  markingId,
  onMarkTreated,
}) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-[13.5px]">
      <thead className="border-b border-rz-line text-[12px] uppercase tracking-wide text-rz-muted">
        <tr>
          <th className="px-4 py-2.5 font-semibold">Colaborador</th>
          <th className="px-4 py-2.5 font-semibold">Dia</th>
          <th className="px-4 py-2.5 font-semibold">Situação</th>
          <th className="px-4 py-2.5 font-semibold">Mensagem</th>
          <th className="px-4 py-2.5" aria-label="Ações" />
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr key={item.id} className="border-b border-rz-line/70 last:border-0">
            <td className="px-4 py-3 font-medium text-rz-ink">{item.employeeName}</td>
            <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDay(item.workDate)}</td>
            <td className="px-4 py-3">
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
                  STATE_CLASS[item.estado]
                )}
              >
                {STATE_LABEL[item.estado] ?? item.estado}
              </span>
            </td>
            <td className="px-4 py-3 text-rz-ink">{item.mensagem}</td>
            <td className="whitespace-nowrap px-4 py-3 text-right">
              {item.tratado ? (
                <span className="text-[12.5px] text-rz-muted">
                  Tratado
                  {item.tratadoEm
                    ? ` a ${new Date(item.tratadoEm).toLocaleDateString('pt-PT')}`
                    : ''}
                </span>
              ) : item.estado !== 'ok' ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-full text-[12.5px]"
                  disabled={markingId === item.id}
                  onClick={() => onMarkTreated(item)}
                >
                  {markingId === item.id ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Marcar como tratado
                </Button>
              ) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
