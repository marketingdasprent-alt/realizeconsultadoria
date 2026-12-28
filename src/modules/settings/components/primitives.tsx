import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSettings } from '../lib/context';
import { departmentLook, initialsOf } from '../lib/palette';
import { SettingsButton } from './controls';

interface SettingsPageProps {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** Página das Definições: título, ação à direita e, no telemóvel, o caminho de volta ao menu. */
export const SettingsPage: React.FC<SettingsPageProps> = ({ title, action, children }) => {
  const { base } = useSettings();
  return (
    <div className="mx-auto max-w-[1216px] px-4 pb-32 pt-4 text-[15px] leading-6 md:px-8 md:pb-24 md:pt-8 lg:px-12">
      <Link
        to={base}
        className="mb-3 inline-flex min-h-11 items-center gap-2 text-rz-muted hover:text-rz-ink md:hidden"
      >
        <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden /> Definições
      </Link>
      <header className="mb-6 flex min-h-9 flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold leading-8 tracking-[-0.01em]">{title}</h1>
        {action}
      </header>
      {children}
    </div>
  );
};

interface SectionProps {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Section: React.FC<SectionProps> = ({ title, action, children, className }) => (
  <section className={cn('mt-8 first:mt-0', className)}>
    <div className="flex min-h-9 items-center justify-between gap-3 border-b border-rz-line pb-2">
      <h2 className="text-base font-semibold leading-6">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

interface RowProps {
  icon?: LucideIcon;
  title: React.ReactNode;
  detail?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

/** Linha com ícone, nome, uma segunda linha opcional e os controlos à direita. */
export const Row: React.FC<RowProps> = ({ icon: Icon, title, detail, children, className }) => (
  <div
    className={cn(
      'flex min-h-[52px] items-center gap-3 border-b border-rz-line py-2 last:border-b-0',
      className
    )}
  >
    {Icon && (
      <Icon className="h-[18px] w-[18px] shrink-0 text-rz-muted" strokeWidth={1.75} aria-hidden />
    )}
    <div className="min-w-0 flex-1">
      <div className="break-words">{title}</div>
      {detail && <div className="break-words text-[13px] leading-5 text-rz-muted">{detail}</div>}
    </div>
    {children}
  </div>
);

interface LinkRowProps extends Omit<RowProps, 'children'> {
  to: string;
  trailing: LucideIcon;
}

export const LinkRow: React.FC<LinkRowProps> = ({ to, trailing: Trailing, ...row }) => (
  <Link to={to} className="block rounded-lg hover:bg-rz-ink/5">
    <Row {...row}>
      <Trailing className="mr-1 h-4 w-4 text-rz-muted" strokeWidth={1.75} aria-hidden />
    </Row>
  </Link>
);

interface PersonAvatarProps {
  name: string;
  department?: string | null;
  size?: 'sm' | 'md' | 'lg';
  /** Fotografia, se houver; sem ela ficam as iniciais. */
  photo?: string | null;
  className?: string;
}

const AVATAR_SIZES = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-[72px] w-[72px] text-2xl',
};

/** Fotografia ou, sem ela, as iniciais na cor do departamento da pessoa. */
export const PersonAvatar: React.FC<PersonAvatarProps> = ({
  name,
  department,
  size = 'md',
  photo,
  className,
}) => {
  const [failed, setFailed] = useState<string | null>(null);
  if (photo && photo !== failed) {
    return (
      <img
        src={photo}
        alt=""
        loading="lazy"
        onError={() => setFailed(photo)}
        className={cn('shrink-0 rounded-full object-cover', AVATAR_SIZES[size], className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ '--h': departmentLook(department).hue } as React.CSSProperties}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        'bg-[hsl(var(--h)_60%_91%)] text-[hsl(var(--h)_65%_28%)] dark:bg-[hsl(var(--h)_32%_20%)] dark:text-[hsl(var(--h)_65%_76%)]',
        AVATAR_SIZES[size],
        className
      )}
    >
      {initialsOf(name)}
    </span>
  );
};

/** Ícone do departamento, na mesma cor das iniciais das pessoas dele. */
export const DepartmentIcon: React.FC<{ name: string | null | undefined; className?: string }> = ({
  name,
  className,
}) => {
  const { icon: Icon, hue } = departmentLook(name);
  return (
    <Icon
      aria-hidden
      strokeWidth={1.75}
      style={{ '--h': hue } as React.CSSProperties}
      className={cn(
        'h-[18px] w-[18px] shrink-0 text-[hsl(var(--h)_65%_34%)] dark:text-[hsl(var(--h)_65%_76%)]',
        className
      )}
    />
  );
};

export const Skeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div role="status" aria-label="A carregar">
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="flex min-h-[52px] items-center gap-3 border-b border-rz-line">
        <span className="h-7 w-7 animate-pulse rounded-full bg-rz-ink/10" />
        <span className="h-3 w-2/5 animate-pulse rounded bg-rz-ink/10" />
      </div>
    ))}
  </div>
);

interface LoadErrorProps {
  what: string;
  onRetry: () => void;
}

export const LoadError: React.FC<LoadErrorProps> = ({ what, onRetry }) => (
  <div role="alert" className="flex flex-wrap items-center gap-3 py-4">
    <p>Não foi possível carregar {what}.</p>
    <SettingsButton onClick={onRetry}>Tentar de novo</SettingsButton>
  </div>
);

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="py-4 text-rz-muted">{children}</p>
);

interface SaveBarProps {
  isPending: boolean;
  /** Razão para não deixar guardar (ex.: falta escolher uma empresa). */
  blocked?: string | null;
  onCancel: () => void;
  onSave: () => void;
}

export const SaveBar: React.FC<SaveBarProps> = ({ isPending, blocked, onCancel, onSave }) => (
  <div
    role="region"
    aria-label="Alterações por guardar"
    className="sticky bottom-4 z-20 ml-auto mt-6 flex w-fit max-w-full flex-wrap items-center justify-end gap-3 rounded-xl border border-rz-line bg-white py-3 pl-5 pr-3 shadow-lg max-md:bottom-24 max-md:w-full"
  >
    <span className="mr-auto" role={blocked ? 'alert' : undefined}>
      {blocked ?? 'Alterações por guardar'}
    </span>
    <SettingsButton onClick={onCancel} disabled={isPending}>
      Cancelar
    </SettingsButton>
    <SettingsButton
      tone="primary"
      onClick={onSave}
      isPending={isPending}
      disabled={Boolean(blocked)}
    >
      Guardar
    </SettingsButton>
  </div>
);
