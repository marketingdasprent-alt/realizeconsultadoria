import {
  Bell,
  Building2,
  Clock,
  FileText,
  LifeBuoy,
  Lock,
  Mail,
  Megaphone,
  Network,
  ShieldCheck,
  SunMoon,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { matchesText } from '@/lib/text';

/** Onde as Definições abrem: conta de colaborador (Workspace) ou conta só de administração. */
export type SettingsShell = 'employee' | 'admin';

export interface SettingsAccess {
  isSuperAdmin: boolean;
  canView: (moduleKey: string) => boolean;
  canViewTopic: (moduleKey: string, topicKey: string) => boolean;
}

export interface SettingsItem {
  /** Último segmento do endereço (`/colaborador/definicoes/<path>`). */
  path: string;
  label: string;
  icon: LucideIcon;
  group: 'company' | 'account';
  /** Outras palavras com que a pesquisa do menu encontra a página. */
  keywords: string;
  /** Só em contas de colaborador (as contas só de administração não têm ficha). */
  employeeOnly?: boolean;
}

export const SETTINGS_GROUPS = [
  { key: 'company', label: 'Empresa' },
  { key: 'account', label: 'A minha conta' },
] as const;

export const SETTINGS_ITEMS: SettingsItem[] = [
  {
    path: 'pessoas',
    label: 'Pessoas',
    icon: Users,
    group: 'company',
    keywords: 'colaboradores equipa função administrador',
  },
  {
    path: 'funcoes',
    label: 'Funções e permissões',
    icon: ShieldCheck,
    group: 'company',
    keywords: 'cargo acesso administrador gerir pode ver pode fazer',
  },
  {
    path: 'departamentos',
    label: 'Departamentos',
    icon: Network,
    group: 'company',
    keywords: 'organograma equipa diretor chefe',
  },
  {
    path: 'empresas',
    label: 'Empresas e grupos',
    icon: Building2,
    group: 'company',
    keywords: 'NIF grupo',
  },
  {
    path: 'suporte',
    label: 'Suporte',
    icon: LifeBuoy,
    group: 'company',
    keywords: 'tickets assuntos sistemas quem responde',
  },
  {
    path: 'avisos',
    label: 'Avisos',
    icon: Megaphone,
    group: 'company',
    keywords: 'comunicados mensagens',
  },
  {
    path: 'emails',
    label: 'E-mails de notificação',
    icon: Mail,
    group: 'company',
    keywords: 'correio destinatários pedidos',
  },
  {
    path: 'os-meus-dados',
    label: 'Os meus dados',
    icon: UserRound,
    group: 'account',
    keywords: 'perfil foto telefone IBAN morada nome',
  },
  {
    path: 'horario',
    label: 'Horário',
    icon: Clock,
    group: 'account',
    keywords: 'turno folga ponto',
    employeeOnly: true,
  },
  {
    path: 'documentos',
    label: 'Documentos',
    icon: FileText,
    group: 'account',
    keywords: 'recibos vencimento equipamentos pessoais',
    employeeOnly: true,
  },
  {
    path: 'notificacoes',
    label: 'Notificações',
    icon: Bell,
    group: 'account',
    keywords: 'avisar push dispositivo som',
    employeeOnly: true,
  },
  {
    path: 'seguranca',
    label: 'Segurança',
    icon: Lock,
    group: 'account',
    keywords: 'palavra-passe password dois passos sessão eliminar conta privacidade',
  },
  {
    path: 'aparencia',
    label: 'Aparência',
    icon: SunMoon,
    group: 'account',
    keywords: 'tema claro escuro instalar',
  },
];

const allowed = (item: SettingsItem, access: SettingsAccess, shell: SettingsShell): boolean => {
  if (item.group === 'account') return shell === 'employee' || !item.employeeOnly;
  if (item.path === 'suporte') return access.canViewTopic('settings', 'support_subjects');
  if (item.path === 'pessoas')
    return access.isSuperAdmin || (access.canView('settings') && access.canView('employees'));
  if (item.path === 'empresas') return access.isSuperAdmin || access.canView('companies');
  return access.isSuperAdmin || access.canView('settings');
};

/** As páginas que esta pessoa pode abrir, pela ordem do menu. */
export const visibleItems = (access: SettingsAccess, shell: SettingsShell): SettingsItem[] =>
  SETTINGS_ITEMS.filter(item => allowed(item, access, shell));

export const searchItems = (items: SettingsItem[], query: string): SettingsItem[] => {
  const term = query.trim();
  return term
    ? items.filter(item => matchesText(term, item.label) || matchesText(term, item.keywords))
    : items;
};

/** Separadores antigos das Configurações (`?tab=`): os endereços guardados continuam a abrir. */
const LEGACY_TABS: Record<string, string> = {
  profile: 'os-meus-dados',
  security: 'seguranca',
  notifications: 'emails',
  avisos: 'avisos',
  suporte: 'suporte',
  equipa: 'departamentos',
};

export const pathForLegacyTab = (tab: string | null): string | null =>
  tab ? (LEGACY_TABS[tab] ?? null) : null;

/** O endereço aberto está dentro das Definições (o menu da app fica recolhido). */
export const isSettingsPath = (pathname: string): boolean =>
  /^(\/colaborador\/definicoes|\/admin\/configuracoes|\/dev\/realize-2\/definicoes)(\/|$)/.test(
    pathname
  );
