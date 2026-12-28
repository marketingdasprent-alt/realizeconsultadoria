import {
  Briefcase,
  Car,
  KeyRound,
  Landmark,
  Megaphone,
  Monitor,
  Scale,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { fold } from '@/lib/text';

export interface DepartmentLook {
  hue: number;
  icon: LucideIcon;
}

const KNOWN: { words: string[]; look: DepartmentLook }[] = [
  { words: ['oficina', 'mecan', 'manuten'], look: { hue: 30, icon: Wrench } },
  { words: ['tvde', 'motorista'], look: { hue: 205, icon: Car } },
  { words: ['frota', 'rent', 'viatura'], look: { hue: 165, icon: KeyRound } },
  { words: ['financ', 'contab', 'tesour'], look: { hue: 95, icon: Wallet } },
  { words: ['direcao', 'administracao', 'gerencia'], look: { hue: 340, icon: Landmark } },
  { words: ['recursos humanos', 'rh'], look: { hue: 290, icon: Users } },
  { words: ['informat', 'tecnolog', 'digital'], look: { hue: 225, icon: Monitor } },
  { words: ['marketing', 'comunic'], look: { hue: 315, icon: Megaphone } },
  { words: ['jurid', 'legal'], look: { hue: 45, icon: Scale } },
];

const FALLBACK_HUES = [250, 185, 15, 130, 270, 60];

/** Cor e ícone de um departamento: os conhecidos têm os seus, os outros uma cor sempre igual. */
export const departmentLook = (name: string | null | undefined): DepartmentLook => {
  const text = fold(name ?? '');
  const words = text.split(/[^a-z0-9]+/);
  const known = KNOWN.find(entry =>
    entry.words.some(word =>
      word.includes(' ') ? text.includes(word) : words.some(w => w.startsWith(word))
    )
  );
  if (known) return known.look;
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return { hue: FALLBACK_HUES[hash % FALLBACK_HUES.length], icon: Briefcase };
};

export const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return `${parts[0][0] ?? ''}${last}`.toUpperCase();
};
