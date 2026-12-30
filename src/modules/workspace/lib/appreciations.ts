// Tipos de apreciação (briefing §7). A gravação (quem envia, quem recebe, mensagem,
// visibilidade) chega com o módulo de Apreciações.
import {
  BadgeCheck,
  Crown,
  Flame,
  HandHeart,
  Heart,
  Lightbulb,
  PartyPopper,
  Rocket,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { TINTS } from '@/lib/tints';

export interface AppreciationType {
  key: string;
  label: string;
  icon: LucideIcon;
  tint: string;
}

export const APPRECIATION_TYPES: AppreciationType[] = [
  {
    key: 'great_work',
    label: 'Excelente trabalho',
    icon: Trophy,
    tint: TINTS.amber,
  },
  {
    key: 'team_spirit',
    label: 'Espírito de equipa',
    icon: Users,
    tint: TINTS.blue,
  },
  {
    key: 'creativity',
    label: 'Criatividade',
    icon: Lightbulb,
    tint: TINTS.lime,
  },
  { key: 'leadership', label: 'Liderança', icon: Crown, tint: TINTS.violet },
  {
    key: 'helpful',
    label: 'Ajuda importante',
    icon: HandHeart,
    tint: TINTS.green,
  },
  {
    key: 'professional',
    label: 'Profissionalismo',
    icon: BadgeCheck,
    tint: TINTS.cyan,
  },
  { key: 'innovation', label: 'Inovação', icon: Rocket, tint: TINTS.purple },
  { key: 'dedication', label: 'Dedicação', icon: Flame, tint: TINTS.orange },
  { key: 'congrats', label: 'Parabéns', icon: PartyPopper, tint: TINTS.pink },
  { key: 'thanks', label: 'Obrigado', icon: Heart, tint: TINTS.red },
];
