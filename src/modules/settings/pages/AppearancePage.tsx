import React from 'react';
import { ChevronRight, Monitor, Moon, Smartphone, Sun, type LucideIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { ROUTES } from '@/lib/constants';
import { isNativeApp } from '@/lib/nativeApp';
import { cn } from '@/lib/utils';
import { LinkRow, Section, SettingsPage } from '../components/primitives';

type Theme = 'light' | 'dark' | 'system';

const THEMES: { value: Theme; label: string; icon: LucideIcon; hint?: string }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor, hint: 'Igual ao do dispositivo' },
];

/** Miniatura do Realize: as cores são as de cada tema, não as do tema em uso. */
const ThemePreview: React.FC<{ dark: boolean; className?: string }> = ({ dark, className }) => (
  <span
    aria-hidden
    className={cn('absolute inset-0 flex', dark ? 'bg-[#14121c]' : 'bg-[#fff]', className)}
  >
    <span className={cn('w-1/4 space-y-2 p-1.5 sm:p-3', dark ? 'bg-[#1c1927]' : 'bg-[#f4f2fa]')}>
      <span className="block h-2 rounded bg-rz-primary" />
      <span className={cn('block h-2 rounded', dark ? 'bg-[#fff]/20' : 'bg-[#14121c]/15')} />
      <span className={cn('block h-2 rounded', dark ? 'bg-[#fff]/20' : 'bg-[#14121c]/15')} />
    </span>
    <span className="flex-1 space-y-3 p-2 sm:p-4">
      <span className={cn('block h-3 w-1/2 rounded', dark ? 'bg-[#fff]/60' : 'bg-[#14121c]/60')} />
      <span className={cn('block h-2 rounded', dark ? 'bg-[#fff]/20' : 'bg-[#14121c]/15')} />
      <span className={cn('block h-2 w-4/5 rounded', dark ? 'bg-[#fff]/20' : 'bg-[#14121c]/15')} />
    </span>
  </span>
);

const AppearancePage: React.FC = () => {
  const { theme = 'system', setTheme } = useTheme();
  return (
    <SettingsPage title="Aparência">
      <fieldset>
        <legend className="mb-3">Tema</legend>
        <div className="grid max-w-[840px] grid-cols-3 gap-3 sm:gap-6">
          {THEMES.map(({ value, label, icon: Icon, hint }) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="theme"
                value={value}
                checked={theme === value}
                onChange={() => setTheme(value)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  'relative block h-24 sm:h-[152px] overflow-hidden rounded-xl border border-rz-line',
                  'outline-2 outline-offset-[3px] outline-rz-primary peer-checked:outline peer-focus-visible:outline'
                )}
              >
                <ThemePreview dark={value === 'dark'} />
                {value === 'system' && (
                  <ThemePreview
                    dark
                    className="[clip-path:polygon(50%_0,100%_0,100%_100%,50%_100%)]"
                  />
                )}
              </span>
              <span className="mt-3 flex items-center gap-2 peer-checked:font-semibold">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden /> {label}
              </span>
              {hint && <span className="block text-[13px] leading-5 text-rz-muted">{hint}</span>}
            </label>
          ))}
        </div>
      </fieldset>
      {!isNativeApp() && (
        <Section title="Aplicação">
          <LinkRow
            to={ROUTES.PUBLIC.INSTALL}
            icon={Smartphone}
            title="Instalar a app no telemóvel ou computador"
            trailing={ChevronRight}
          />
        </Section>
      )}
    </SettingsPage>
  );
};

export default AppearancePage;
