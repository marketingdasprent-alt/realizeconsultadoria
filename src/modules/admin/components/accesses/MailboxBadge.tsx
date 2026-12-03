import React from 'react';
import { AlertTriangle, CheckCircle2, CircleDashed } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MailboxState } from '../../lib/credentials';

const STATE: Record<MailboxState, { label: string; icon: typeof CheckCircle2; className: string }> =
  {
    linked: { label: 'Ligada', icon: CheckCircle2, className: 'bg-emerald-50 text-emerald-700' },
    error: { label: 'Com erro', icon: AlertTriangle, className: 'bg-rose-50 text-rose-700' },
    pending: { label: 'Por ligar', icon: CircleDashed, className: 'bg-amber-50 text-amber-800' },
    nobody: { label: 'Sem pessoas', icon: CircleDashed, className: 'bg-rz-canvas text-rz-muted' },
  };

/** O estado da caixa no Webmail (Ligada, Com erro, Por ligar, Sem pessoas). */
export const MailboxBadge: React.FC<{ state: MailboxState; title?: string }> = ({
  state,
  title,
}) => {
  const badge = STATE[state];
  const Icon = badge.icon;
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
        badge.className
      )}
      title={title}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden /> {badge.label}
    </span>
  );
};
