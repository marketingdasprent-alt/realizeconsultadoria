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
    // «Inativo» já é o título da secção onde o cartão aparece: aqui só as outras marcas
    const badges = personBadges({ is_active: person.isActive, user_id: person.userId }).filter(
      badge => badge !== 'Inativo'
    );
    const details = [person.position, person.department].filter(Boolean).join(' · ');
    return (
      <li
        {...rest}
        ref={ref}
        className={cn(
          'rz-rise flex min-h-[88px] min-w-0 items-center gap-3.5 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-rz-line transition-colors focus-within:ring-2 focus-within:ring-rz-primary hover:ring-rz-primary/40',
          className
        )}
      >
        <Link
          to={to}
          className="flex min-w-0 flex-1 items-center gap-3.5 rounded-xl focus-visible:outline-none"
        >
          <UserAvatar
            name={person.name}
            userId={person.userId}
            src={avatarSrc}
            size="md"
            status={status}
            className={cn(!person.isActive && 'opacity-50 grayscale')}
          />
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-baseline gap-1.5">
              <span
                className={cn(
                  'truncate text-[15px] font-semibold',
                  !person.isActive && 'text-rz-muted'
                )}
              >
                {person.name}
              </span>
              {person.isSelf && <span className="shrink-0 text-[13px] text-rz-muted">(eu)</span>}
            </span>
            <span className="mt-0.5 block truncate text-[13px] text-rz-ink/80">
              {details || 'Colaborador'}
            </span>
            {showCompany && person.companyName && (
              <span className="block truncate text-[12px] text-rz-muted">{person.companyName}</span>
            )}
          </span>
        </Link>
        {badges.length > 0 && (
          <span className="flex shrink-0 flex-col items-end gap-1">
            {badges.map(badge => (
              <span
                key={badge}
                className="rounded-full bg-rz-canvas px-2 py-0.5 text-[11px] font-semibold text-rz-muted"
              >
                {badge}
              </span>
            ))}
          </span>
        )}
        {person.inChat && !person.isSelf && (
          <button
            type="button"
            onClick={onMessage}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-rz-muted transition-colors hover:bg-rz-primary-soft hover:text-rz-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rz-primary"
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
