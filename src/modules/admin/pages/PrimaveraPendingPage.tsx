import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/hooks/use-toast';
import { PrimaveraPendingHelp } from '../components/primavera/PrimaveraPendingHelp';
import { PrimaveraPendingTable } from '../components/primavera/PrimaveraPendingTable';
import { usePrimaveraPending } from '../hooks/usePrimaveraPending';
import type { PrimaveraSyncItem } from '../services/primaveraSyncService';

interface FilterProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const Filter: React.FC<FilterProps> = ({ id, label, checked, onChange }) => (
  <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-[13.5px] text-rz-ink">
    <Checkbox id={id} checked={checked} onCheckedChange={value => onChange(value === true)} />
    {label}
  </label>
);

/**
 * Pendentes PRIMAVERA: o que o serviço de integração não conseguiu lançar sozinho (ambiente de
 * produção). O admin só marca como tratado; o resto é escrito pelo serviço.
 */
const PrimaveraPendingPage: React.FC = () => {
  const [showTreated, setShowTreated] = useState(false);
  const [showOk, setShowOk] = useState(false);
  const { items, isLoading, error, markTreated, markingId } = usePrimaveraPending({
    showTreated,
    showOk,
  });

  const handleMarkTreated = async (item: PrimaveraSyncItem) => {
    try {
      await markTreated(item.id);
      toast({ title: 'Marcado como tratado' });
    } catch (err: unknown) {
      const description = err instanceof Error ? err.message : 'Tente novamente.';
      toast({ title: 'Não foi possível', description, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Pendentes PRIMAVERA"
        description="Diferenças entre o Realize e o PRIMAVERA que o RH tem de ver"
      />
      <CompanyScopeNotice />
      <PrimaveraPendingHelp />
      <section className="overflow-hidden rounded-[28px] bg-white shadow-rz-soft ring-1 ring-rz-line">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-rz-line px-4 py-3">
          <Filter
            id="primavera-show-treated"
            label="Mostrar tratados"
            checked={showTreated}
            onChange={setShowTreated}
          />
          <Filter
            id="primavera-show-ok"
            label="Mostrar também os que estão certos (ok)"
            checked={showOk}
            onChange={setShowOk}
          />
          <span className="ml-auto text-[12.5px] text-rz-muted">{items.length} linhas</span>
        </div>
        {isLoading ? (
          <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-rz-primary" />
        ) : error ? (
          <p className="px-6 py-12 text-center text-sm text-rose-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-rz-muted">
            Nada pendente. Está tudo certo no PRIMAVERA.
          </p>
        ) : (
          <PrimaveraPendingTable
            items={items}
            markingId={markingId}
            onMarkTreated={item => void handleMarkTreated(item)}
          />
        )}
      </section>
    </div>
  );
};

export default PrimaveraPendingPage;
