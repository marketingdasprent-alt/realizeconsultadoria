import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSettings } from '../lib/context';
import { SETTINGS_GROUPS, searchItems, type SettingsItem } from '../lib/nav';
import { preloadPage } from '../pages/registry';
import { SearchField } from './controls';

interface SettingsNavProps {
  items: SettingsItem[];
  className?: string;
}

/** Menu das Definições: primeiro a empresa (para quem administra), depois a conta da pessoa. */
export const SettingsNav: React.FC<SettingsNavProps> = ({ items, className }) => {
  const { base, shell } = useSettings();
  const [query, setQuery] = useState('');
  const found = searchItems(items, query);

  return (
    <nav
      aria-label="Definições"
      className={cn('text-[15px] leading-5 md:w-[264px] md:shrink-0', className)}
    >
      <Link
        to={shell === 'admin' ? '/admin' : base.replace(/\/definicoes$/, '') || '/colaborador'}
        className="flex min-h-9 items-center gap-3 rounded-lg px-3 py-2 text-rz-muted hover:bg-rz-ink/5 hover:text-rz-ink"
      >
        <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden /> Voltar
      </Link>
      <SearchField
        value={query}
        onChange={setQuery}
        label="Procurar nas definições"
        className="mt-2"
      />
      {SETTINGS_GROUPS.map(group => {
        const own = found.filter(item => item.group === group.key);
        if (!own.length) return null;
        return (
          <div key={group.key}>
            <h2 className="mx-3 mb-1 mt-5 text-xs font-medium leading-4 text-rz-muted">
              {group.label}
            </h2>
            {own.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={`${base}/${path}`}
                onPointerEnter={() => preloadPage(path)}
                className={({ isActive }) =>
                  cn(
                    'group flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 transition-colors md:min-h-9',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-rz-primary',
                    isActive
                      ? 'bg-[hsl(252_90%_94%)] font-medium dark:bg-[hsl(252_35%_17%)]'
                      : 'hover:bg-rz-ink/5'
                  )
                }
              >
                <Icon
                  className="h-[18px] w-[18px] shrink-0 text-rz-muted group-aria-[current=page]:text-rz-primary"
                  strokeWidth={1.75}
                  aria-hidden
                />
                {label}
              </NavLink>
            ))}
          </div>
        );
      })}
      {!found.length && <p className="px-3 py-4 text-rz-muted">Nada com esse nome.</p>}
    </nav>
  );
};
