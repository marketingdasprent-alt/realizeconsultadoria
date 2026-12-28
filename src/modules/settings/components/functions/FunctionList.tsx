import React from 'react';
import { ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SELECT } from '../../lib/styles';
import type { PositionItem } from '@/modules/admin/services/catalogService';

export interface FunctionGroup {
  label: string;
  isAdmin: boolean;
  items: PositionItem[];
}

interface FunctionListProps {
  groups: FunctionGroup[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** Funções à esquerda; no telemóvel, uma lista de escolher. */
export const FunctionList: React.FC<FunctionListProps> = ({ groups, selectedId, onSelect }) => {
  const shown = groups.filter(group => group.items.length > 0);
  return (
    <>
      <select
        aria-label="Função"
        value={selectedId ?? ''}
        onChange={event => onSelect(event.target.value)}
        className={cn(SELECT, 'mb-6 h-11 md:hidden')}
      >
        {shown.map(group => (
          <optgroup key={group.label} label={group.label} className="bg-rz-canvas text-rz-ink">
            {group.items.map(item => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <nav aria-label="Funções" className="max-md:hidden">
        {shown.map(group => {
          const Icon: LucideIcon = group.isAdmin ? ShieldCheck : UserRound;
          return (
            <div key={group.label} className="mb-4">
              <p className="px-3 pb-1 text-[13px] leading-5 text-rz-muted">{group.label}</p>
              {group.items.map(item => {
                const selected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={selected || undefined}
                    onClick={() => onSelect(item.id)}
                    className={cn(
                      'flex min-h-9 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-rz-primary',
                      selected ? 'bg-rz-primary-soft font-medium' : 'hover:bg-rz-ink/5'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-[18px] w-[18px] shrink-0',
                        selected ? 'text-rz-primary' : 'text-rz-muted'
                      )}
                      strokeWidth={1.75}
                      aria-hidden
                    />
                    <span className="min-w-0 break-words">{item.name}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>
    </>
  );
};
