import React from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AvatarStatus } from '@/modules/workspace/components/UserAvatar';
import { UserAvatar } from '@/modules/workspace/components/UserAvatar';
import { personBadges } from '../../lib/personProfile';
import type { PersonEntry } from '../../lib/mergePeople';

interface AdminPersonCardProps extends Omit<React.HTMLAttributes<HTMLLIElement>, 'children'> {
  person: PersonEntry;
  to: string;
  avatarSrc: string | null;
  status?: AvatarStatus;
  /** Mostra a empresa (quando se veem várias). */
  showCompany: boolean;
  onMessage: () => void;
}

/**
 * Cartão de uma ficha no Diretório de administração: como o dos colegas, com as marcas e a empresa.
 * Reencaminha ref e propriedades para o `<li>`: o menu de contexto (Radix) liga-se a ele.
 */
export const AdminPersonCard = React.forwardRef<HTMLLIElement, AdminPersonCardProps>(
  ({ person, to, avatarSrc, status, showCompany, onMessage, className, ...rest }, ref) => {
    const badges = personBadges({ is_active: person.isActive, user_id: person.userId });
    const details = [person.position, person.department].filter(Boolean).join(' · ');
    return (
      <li
        {...rest}
        ref={ref}
        className={cn(
          'rz-rise flex items-center gap-3 rounded-[24px] bg-white p-4 shadow-rz-soft ring-1 ring-rz-line',
          className
        )}
      >
        <Link to={to} className="flex min-w-0 flex-1 items-center gap-3">
          <UserAvatar
            name={person.name}
            userId={person.userId}
            src={avatarSrc}
            size="lg"
            status={status}
            className={cn(!person.isActive && 'opacity-60 grayscale')}
          />
          <span className="min-w-0">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[15px] font-bold">{person.name}</span>
              {person.isSelf && <span className="shrink-0 text-[13px] text-rz-muted">(eu)</span>}
            </span>
            <span className="block truncate text-[13px] text-rz-muted">
              {details || 'Colaborador'}
            </span>
            {showCompany && person.companyName && (
              <span className="block truncate text-[12px] text-rz-muted">{person.companyName}</span>
            )}
            {badges.length > 0 && (
              <span className="mt-1 flex flex-wrap gap-1.5">
                {badges.map(badge => (
                  <span
                    key={badge}
                    className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500"
                  >
                    {badge}
                  </span>
                ))}
              </span>
            )}
          </span>
        </Link>
        {person.inChat && !person.isSelf && (
          <button
            type="button"
            onClick={onMessage}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rz-primary-soft text-rz-primary transition-colors hover:bg-rz-primary hover:text-white"
            aria-label={`Mensagem para ${person.name}`}
          >
            <MessageCircle className="h-[18px] w-[18px]" />
          </button>
        )}
      </li>
    );
  }
);
AdminPersonCard.displayName = 'AdminPersonCard';
