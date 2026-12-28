import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface FactProps {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
}

/** Um dado da pessoa: o nome do campo por cima e o valor por baixo. */
export const Fact: React.FC<FactProps> = ({ icon: Icon, label, value }) => (
  <div className="flex min-h-[60px] items-center gap-3 border-b border-rz-line py-2 last:border-b-0">
    <Icon className="h-[18px] w-[18px] shrink-0 text-rz-muted" strokeWidth={1.75} aria-hidden />
    <dl className="min-w-0 flex-1">
      <dt className="text-[13px] leading-5 text-rz-muted">{label}</dt>
      <dd className="break-words">
        {value || <span className="text-rz-muted">Por preencher</span>}
      </dd>
    </dl>
  </div>
);
