// Ícone e cor de cada tipo de ausência (os nomes continuam em @/lib/absence-types).
import {
  Baby,
  CircleEllipsis,
  GraduationCap,
  HeartPulse,
  Palmtree,
  Stethoscope,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { TINTS } from '@/lib/tints';

export const ABSENCE_TYPE_STYLES: Record<string, { icon: LucideIcon; tint: string }> = {
  vacation: { icon: Palmtree, tint: TINTS.lime },
  sick_leave: { icon: HeartPulse, tint: TINTS.red },
  appointment: { icon: Stethoscope, tint: TINTS.blue },
  personal_leave: { icon: UserRound, tint: TINTS.violet },
  maternity: { icon: Baby, tint: TINTS.pink },
  paternity: { icon: Baby, tint: TINTS.cyan },
  training: { icon: GraduationCap, tint: TINTS.amber },
  other: { icon: CircleEllipsis, tint: TINTS.slate },
};

export const absenceTypeStyle = (type: string) =>
  ABSENCE_TYPE_STYLES[type] ?? ABSENCE_TYPE_STYLES.other;

/** Cores das etiquetas de estado. */
export const STATUS_CHIP: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-700',
  partially_approved: 'bg-sky-100 text-sky-800',
};
