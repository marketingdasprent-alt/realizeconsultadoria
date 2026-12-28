import React from 'react';
import { cn } from '@/lib/utils';
import { SCOPE_TEXT, type AdminScope } from '../../lib/functionAccess';
import { SCOPE_ICONS } from '../../lib/icons';

const ORDER: AdminScope[] = ['team', 'company', 'group', 'custom', 'all'];

interface ScopePickerProps {
  value: AdminScope;
  onChange: (value: AdminScope) => void;
}

/** «Pode ver»: de quem são os dados que a função vê. Uma só escolha, com explicação por baixo. */
export const ScopePicker: React.FC<ScopePickerProps> = ({ value, onChange }) => (
  <fieldset className="mt-8">
    <legend className="mb-3 text-base font-semibold leading-6">Pode ver</legend>
    <div className="grid overflow-hidden rounded-xl border border-rz-line md:grid-cols-5">
      {ORDER.map(scope => {
        const Icon = SCOPE_ICONS[scope];
        const selected = scope === value;
        return (
          <label
            key={scope}
            className={cn(
              'relative flex min-h-11 cursor-pointer items-center gap-2 border-rz-line p-3 text-[13px] leading-5 max-md:border-t max-md:first:border-t-0 md:flex-col md:items-start md:border-l md:first:border-l-0',
              'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-rz-primary',
              selected ? 'bg-rz-primary-soft' : 'hover:bg-rz-ink/5'
            )}
          >
            <input
              type="radio"
              name="function-scope"
              className="sr-only"
              checked={selected}
              onChange={() => onChange(scope)}
            />
            <Icon
              className={cn(
                'h-[18px] w-[18px] shrink-0',
                selected ? 'text-rz-primary' : 'text-rz-muted'
              )}
              strokeWidth={1.75}
              aria-hidden
            />
            {SCOPE_TEXT[scope].label}
          </label>
        );
      })}
    </div>
    <p className="mt-2 text-[13px] leading-5 text-rz-muted">{SCOPE_TEXT[value].hint}</p>
  </fieldset>
);
