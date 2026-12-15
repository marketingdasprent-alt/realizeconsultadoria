import React from 'react';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/modules/workspace/components/UserAvatar';

interface AssigneeAvatarProps {
  /** null = ticket sem responsável (círculo tracejado com "?"). */
  name: string | null;
  photo?: string | null;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const EMPTY_SIZES = { xs: 'h-7 w-7 text-[11px]', sm: 'h-9 w-9 text-xs', md: 'h-11 w-11 text-sm' };

/** Fotografia ou iniciais de quem responde; sem responsável, um "?" tracejado. */
export const AssigneeAvatar: React.FC<AssigneeAvatarProps> = ({
  name,
  photo,
  size = 'sm',
  className,
}) =>
  name ? (
    <UserAvatar name={name} src={photo} size={size} className={className} />
  ) : (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-rz-muted/60 font-bold text-rz-muted',
        EMPTY_SIZES[size],
        className
      )}
      role="img"
      aria-label="Sem responsável"
    >
      ?
    </span>
  );
