import React, { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface UnderlineTabsProps<T extends string> {
  label: string;
  tabs: readonly { value: T; label: string; icon: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
  children: React.ReactNode;
}

const STEP: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

/** Separadores com um traço por baixo do que está aberto; as setas do teclado mudam de separador. */
export const UnderlineTabs = <T extends string>({
  label,
  tabs,
  value,
  onChange,
  children,
}: UnderlineTabsProps<T>) => {
  const id = useId();

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = STEP[event.key];
    if (!step) return;
    event.preventDefault();
    const index = tabs.findIndex(tab => tab.value === value);
    const next = tabs[(index + step + tabs.length) % tabs.length].value;
    onChange(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };

  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="mb-4 flex gap-6 overflow-x-auto border-b border-rz-line [scrollbar-width:none]"
      >
        {tabs.map(({ value: tab, label: name, icon: Icon }) => (
          <button
            key={tab}
            id={`${id}-${tab}`}
            type="button"
            role="tab"
            aria-selected={tab === value}
            aria-controls={`${id}-panel`}
            tabIndex={tab === value ? 0 : -1}
            onClick={() => onChange(tab)}
            className={cn(
              'flex h-10 shrink-0 items-center gap-2 border-b-2 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rz-primary',
              tab === value
                ? 'border-rz-primary text-rz-ink'
                : 'border-transparent text-rz-muted hover:text-rz-ink'
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`}>
        {children}
      </div>
    </>
  );
};
