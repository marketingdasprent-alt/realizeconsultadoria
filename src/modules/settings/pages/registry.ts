import { retryImport, lazyRetry } from '@/lib/lazy-retry';

/** Um ficheiro por página; são pedidos em segundo plano mal as Definições abrem. */
const LOADERS = {
  pessoas: () => import('./PeoplePage'),
  funcoes: () => import('./FunctionsPage'),
  departamentos: () => import('./DepartmentsPage'),
  empresas: () => import('./CompaniesPage'),
  suporte: () => import('./SupportPage'),
  avisos: () => import('./NoticesPage'),
  emails: () => import('./EmailsPage'),
  'os-meus-dados': () => import('./MyDataPage'),
  horario: () => import('./SchedulePage'),
  documentos: () => import('./DocumentsPage'),
  notificacoes: () => import('./NotificationsPage'),
  seguranca: () => import('./SecurityPage'),
  aparencia: () => import('./AppearancePage'),
} as const;

export type SettingsPath = keyof typeof LOADERS;

export const SETTINGS_PAGES = Object.fromEntries(
  Object.entries(LOADERS).map(([path, loader]) => [path, lazyRetry(loader)])
) as Record<SettingsPath, ReturnType<typeof lazyRetry>>;

/** Adianta o ficheiro da página. Se falhar, a página volta a pedi-lo ao abrir. */
export const preloadPage = (path: string): void => {
  const loader = LOADERS[path as SettingsPath];
  if (loader) void retryImport<unknown>(loader).catch(() => undefined);
};
