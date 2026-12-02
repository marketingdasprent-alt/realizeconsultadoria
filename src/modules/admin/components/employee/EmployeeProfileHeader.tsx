import { format, parseISO } from 'date-fns';
import { pt } from 'date-fns/locale';
import { ArrowLeft, Briefcase, Cake, Mail, Phone, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/modules/workspace/components/UserAvatar';
import { EmployeeActionsMenu } from './EmployeeActionsMenu';
import type { EmployeeRecord } from './EmployeeGeneralTab';

interface EmployeeProfileHeaderProps {
  employee: EmployeeRecord;
  avatarUrl: string | null;
  onChanged: () => void;
  onBack: () => void;
}

const Chip: React.FC<{ icon: LucideIcon; href?: string; children: React.ReactNode }> = ({
  icon: Icon,
  href,
  children,
}) => {
  const className =
    'inline-flex items-center gap-1.5 rounded-full bg-rz-canvas px-3 py-1.5 text-[12.5px] font-semibold text-rz-muted';
  const content = (
    <>
      <Icon className="h-3.5 w-3.5" />
      {children}
    </>
  );
  return href ? (
    <a href={href} className={cn(className, 'hover:text-rz-ink')}>
      {content}
    </a>
  ) : (
    <span className={className}>{content}</span>
  );
};

const day = (iso: string, pattern: string) => format(parseISO(iso), pattern, { locale: pt });

/** Topo da ficha: fotografia, nome, cargo e empresa, contactos e o menu de ações. */
export const EmployeeProfileHeader = ({
  employee,
  avatarUrl,
  onChanged,
  onBack,
}: EmployeeProfileHeaderProps) => {
  const role = [employee.position, employee.companies?.name].filter(Boolean).join(' · ');

  return (
    <section className="rounded-[28px] bg-white p-4 shadow-rz-soft ring-1 ring-rz-line sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-rz-muted transition-colors hover:bg-rz-canvas hover:text-rz-ink"
          aria-label="Voltar aos colaboradores"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <UserAvatar
          name={employee.name}
          src={avatarUrl}
          size="lg"
          className={cn(!employee.is_active && 'opacity-60 grayscale')}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-extrabold leading-tight tracking-tight sm:text-[28px]">
              {employee.name}
            </h1>
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-[12px] font-bold',
                employee.is_active
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              )}
            >
              {employee.is_active ? 'Ativo' : 'Inativo'}
            </span>
          </div>
          {role && <p className="mt-0.5 text-[14px] text-rz-muted">{role}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip icon={Mail} href={`mailto:${employee.email}`}>
              {employee.email}
            </Chip>
            {employee.phone && (
              <Chip icon={Phone} href={`tel:${employee.phone.replace(/\s/g, '')}`}>
                {employee.phone}
              </Chip>
            )}
            {employee.birth_date && (
              <Chip icon={Cake}>Faz anos a {day(employee.birth_date, "d 'de' MMMM")}</Chip>
            )}
            {employee.hire_date && (
              <Chip icon={Briefcase}>Desde {day(employee.hire_date, 'dd/MM/yyyy')}</Chip>
            )}
          </div>
        </div>
        <EmployeeActionsMenu employee={employee} onChanged={onChanged} />
      </div>
    </section>
  );
};
