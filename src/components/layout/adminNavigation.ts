// Navegação do painel de administração (Realize 2.0): módulos agrupados por função, cada um
// com o mosaico colorido do colaborador. `moduleKey` é a permissão que o mostra.
import {
  Building2,
  ClipboardCheck,
  Clock,
  Headset,
  KeyRound,
  LayoutDashboard,
  MailCheck,
  Megaphone,
  Palmtree,
  Scale,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@/lib/constants';

export interface AdminNavItem {
  href: string;
  icon: LucideIcon;
  label: string;
  moduleKey: string;
  /** Outras permissões que também mostram o módulo (ex.: Pedidos, dentro de Férias e Ausências). */
  alsoFor?: string[];
  /** Gradiente do mosaico do ícone (classes Tailwind). */
  tint: string;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    label: 'Geral',
    items: [
      {
        href: ROUTES.ADMIN.DASHBOARD,
        icon: LayoutDashboard,
        label: 'Dashboard',
        moduleKey: 'dashboard',
        tint: 'from-violet-500 to-indigo-500',
      },
    ],
  },
  {
    label: 'Pessoas',
    items: [
      {
        href: ROUTES.ADMIN.EMPLOYEES,
        icon: Users,
        label: 'Colaboradores',
        moduleKey: 'employees',
        tint: 'from-fuchsia-400 to-purple-600',
      },
      {
        href: ROUTES.ADMIN.CALENDAR,
        icon: Palmtree,
        label: 'Férias e Ausências',
        moduleKey: 'calendar',
        alsoFor: ['requests'],
        tint: 'from-rose-400 to-red-500',
      },
      {
        href: ROUTES.ADMIN.FINANCE,
        icon: Wallet,
        label: 'Financeiro',
        moduleKey: 'employees',
        tint: 'from-emerald-400 to-teal-600',
      },
      {
        href: ROUTES.ADMIN.TIMECLOCK,
        icon: Clock,
        label: 'Ponto',
        moduleKey: 'timeclock',
        tint: 'from-indigo-400 to-blue-600',
      },
      {
        href: ROUTES.ADMIN.PRIMAVERA_PENDING,
        icon: ClipboardCheck,
        label: 'Pendentes PRIMAVERA',
        moduleKey: 'employees',
        alsoFor: ['timeclock', 'calendar'],
        tint: 'from-lime-400 to-green-600',
      },
      {
        href: ROUTES.ADMIN.BROADCASTS,
        icon: Megaphone,
        label: 'Comunicados',
        moduleKey: 'marketing',
        tint: 'from-amber-400 to-orange-500',
      },
    ],
  },
  {
    label: 'Empresa',
    items: [
      {
        href: ROUTES.ADMIN.COMPANIES,
        icon: Building2,
        label: 'Empresas',
        moduleKey: 'companies',
        tint: 'from-sky-400 to-blue-600',
      },
      {
        href: ROUTES.ADMIN.ACCESSES,
        icon: KeyRound,
        label: 'Acessos e Equipamentos',
        moduleKey: 'accesses',
        tint: 'from-teal-400 to-cyan-600',
      },
      {
        href: ROUTES.ADMIN.LEGAL,
        icon: Scale,
        label: 'Jurídico',
        moduleKey: 'legal',
        tint: 'from-orange-400 to-rose-500',
      },
    ],
  },
  {
    label: 'Apoio',
    items: [
      {
        href: ROUTES.ADMIN.SUPPORT,
        icon: Headset,
        label: 'Suporte',
        moduleKey: 'support',
        tint: 'from-cyan-400 to-sky-600',
      },
      {
        href: ROUTES.ADMIN.MAIL_CLIENTS,
        icon: MailCheck,
        label: 'Realize Mail',
        moduleKey: 'support',
        tint: 'from-violet-500 to-indigo-600',
      },
    ],
  },
];

export const ADMIN_SETTINGS_ITEM: AdminNavItem = {
  href: ROUTES.ADMIN.SETTINGS,
  icon: Settings,
  label: 'Configurações',
  moduleKey: 'settings',
  tint: 'from-slate-400 to-slate-600',
};

/** Módulo da página aberta (o de caminho mais comprido que a contém), para o cabeçalho. */
export const findAdminNavItem = (pathname: string): AdminNavItem | null => {
  const items = [...ADMIN_NAV_GROUPS.flatMap(group => group.items), ADMIN_SETTINGS_ITEM];
  return (
    items
      .filter(item =>
        item.href === ROUTES.ADMIN.DASHBOARD
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`)
      )
      .sort((a, b) => b.href.length - a.href.length)[0] ?? null
  );
};

/**
 * Só os grupos (e módulos) que o admin pode ver; grupos vazios desaparecem. Sem acesso a salários
 * (`salaryBlocked`), o Financeiro sai do menu.
 */
export const visibleAdminGroups = (
  canView: (moduleKey: string) => boolean,
  salaryBlocked = false
): AdminNavGroup[] =>
  ADMIN_NAV_GROUPS.map(group => ({
    ...group,
    items: group.items.filter(
      item =>
        !(salaryBlocked && item.href === ROUTES.ADMIN.FINANCE) &&
        (canView(item.moduleKey) || (item.alsoFor ?? []).some(key => canView(key)))
    ),
  })).filter(group => group.items.length > 0);
