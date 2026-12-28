import React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { Loader2, Search, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD } from '../lib/styles';

interface SettingsButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'primary' | 'line' | 'quiet' | 'danger';
  icon?: LucideIcon;
  isPending?: boolean;
}

const TONES = {
  primary: 'bg-rz-primary px-4 font-semibold text-white hover:bg-rz-primary/90',
  line: 'border border-rz-line px-4 text-rz-ink hover:bg-rz-ink/5',
  quiet: 'px-3 text-rz-muted hover:bg-rz-ink/5 hover:text-rz-ink',
  danger: 'border border-rz-line px-4 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400',
};

/** Botão das Definições: 36px de altura, cantos discretos e sem sombra. */
export const SettingsButton = React.forwardRef<HTMLButtonElement, SettingsButtonProps>(
  ({ tone = 'line', icon: Icon, isPending, className, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      disabled={disabled || isPending}
      className={cn(
        'inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[15px] transition-colors',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rz-primary disabled:opacity-50',
        TONES[tone],
        className
      )}
      {...props}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        Icon && <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
      )}
      {children}
    </button>
  )
);
SettingsButton.displayName = 'SettingsButton';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
}

/** Botão só com ícone; o nome é lido por leitores de ecrã e aparece ao passar o rato. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon: Icon, label, className, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rz-muted transition-colors hover:bg-rz-ink/5 hover:text-rz-ink',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-rz-primary disabled:opacity-50',
        className
      )}
      {...props}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
    </button>
  )
);
IconButton.displayName = 'IconButton';

interface SettingsSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}

export const SettingsSwitch: React.FC<SettingsSwitchProps> = ({
  checked,
  onCheckedChange,
  label,
  disabled,
  id,
}) => (
  <SwitchPrimitive.Root
    id={id}
    checked={checked}
    onCheckedChange={onCheckedChange}
    disabled={disabled}
    aria-label={label}
    className={cn(
      'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
      // Área de toque maior do que o desenho (44px no telemóvel).
      "after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']",
      'bg-slate-500 data-[state=checked]:bg-rz-primary dark:bg-neutral-600 dark:data-[state=checked]:bg-rz-primary',
      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rz-primary disabled:opacity-50'
    )}
  >
    <SwitchPrimitive.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-[#fff] transition-transform data-[state=checked]:translate-x-[18px]" />
  </SwitchPrimitive.Root>
);

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}

export const SearchField: React.FC<SearchFieldProps> = ({
  value,
  onChange,
  label,
  placeholder = 'Procurar',
  className,
}) => (
  <div className={cn('relative', className)}>
    <Search
      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rz-muted"
      strokeWidth={1.75}
      aria-hidden
    />
    <input
      type="search"
      value={value}
      onChange={event => onChange(event.target.value)}
      aria-label={label}
      placeholder={placeholder}
      className={cn(FIELD, 'pl-10')}
    />
  </div>
);
