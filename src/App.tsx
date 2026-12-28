import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from 'next-themes';
import { Suspense } from 'react';
import { lazyRetry as lazy } from '@/lib/lazy-retry';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { LoginAlias } from '@/components/LoginAlias';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RemountOnUserChange } from '@/components/RemountOnUserChange';
import { AppManifestSync } from '@/components/AppManifestSync';
import { ROUTES } from '@/lib/constants';
import { persistQueries, restoreQueries } from '@/lib/query-persist';
import { GlobalErrorBoundary } from '@/components/GlobalErrorBoundary';
import {
  AdminGate,
  AdminPageFrame,
  AdminSettingsRoute,
  AdminEmployeesRoute,
  AdminSupportRoute,
  AdminTimeClockRoute,
  AppShell,
} from './components/layout/AdminArea';
import { WorkdayProvider } from './modules/timeclock/context/WorkdayProvider';
import { ALL_MODULES, type ModuleKey } from './modules/workspace/lib/navigation';
import MessengerPage from './modules/messenger/pages/MessengerPage';
import RequestsRedirect from './modules/admin/pages/RequestsRedirect';
import { TicketsRedirect } from './modules/support/components/TicketsRedirect';
import { EmployeesAdminGate } from './modules/admin/components/EmployeesAdminGate';

const Index = lazy(() => import('./pages/Index'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const CookiesPolicyPage = lazy(() => import('./pages/CookiesPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const AdminDashboard = lazy(() => import('./modules/admin/pages/AdminDashboard'));
const CompaniesPage = lazy(() => import('./modules/admin/pages/CompaniesPage'));
const CompanyFormPage = lazy(() => import('./modules/admin/pages/CompanyFormPage'));
const LegacySharingRedirect = lazy(() => import('./modules/admin/pages/LegacySharingRedirect'));
const EmployeesPage = lazy(() => import('./modules/admin/pages/EmployeesPage'));
const EmployeeFormPage = lazy(() => import('./modules/admin/pages/EmployeeFormPage'));
const PersonRecordPage = lazy(() => import('./modules/admin/pages/PersonRecordPage'));
const CalendarPage = lazy(() => import('./modules/admin/pages/CalendarPage'));
const BroadcastsPage = lazy(() => import('./modules/admin/pages/BroadcastsPage'));
const MailClientsPage = lazy(() => import('./modules/admin/pages/MailClientsPage'));
const PrimaveraPendingPage = lazy(() => import('./modules/admin/pages/PrimaveraPendingPage'));
const FinancePage = lazy(() => import('./modules/admin/pages/FinancePage'));
const SupportTicketsPage = lazy(() => import('./modules/admin/pages/SupportTicketsPage'));
const AccessesPage = lazy(() => import('./modules/admin/pages/AccessesPage'));
const LegalPage = lazy(() => import('./modules/admin/pages/LegalPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const TicketsEntry = lazy(() => import('./modules/support/pages/TicketsEntry'));
const MyDocumentsPage = lazy(() => import('./modules/documents/pages/MyDocumentsPage'));
const MyTimeClockPage = lazy(() => import('./modules/timeclock/pages/MyTimeClockPage'));
const TimeClockNfcPage = lazy(() => import('./modules/timeclock/pages/TimeClockNfcPage'));
const TimeClockAdminPage = lazy(() => import('./modules/timeclock/pages/TimeClockAdminPage'));
const ModuleComingSoonPage = lazy(() => import('./modules/workspace/pages/ModuleComingSoonPage'));
const ProfilePage = lazy(() => import('./modules/workspace/pages/ProfilePage'));
const SettingsLayout = lazy(() => import('./modules/settings/components/SettingsLayout'));
const WebmailPage = lazy(() => import('./modules/webmail/pages/WebmailPage'));
const TasksPage = lazy(() => import('./modules/tasks/pages/TasksPage'));
const MyCalendarPage = lazy(() => import('./modules/calendar/pages/CalendarPage'));
const OrgChartPage = lazy(() => import('./modules/social/pages/OrgChartPage'));
const FeedPage = lazy(() => import('./modules/social/pages/FeedPage'));
const AbsencesPage = lazy(() => import('./modules/absences/pages/AbsencesPage'));
const PeoplePage = lazy(() => import('./modules/social/pages/PeoplePage'));
const AiPage = lazy(() => import('./modules/ai/pages/AiPage'));
const ColleagueProfileEntry = lazy(() => import('./modules/social/pages/ColleagueProfileEntry'));
const AppreciationsPage = lazy(() => import('./modules/social/pages/AppreciationsPage'));
const AuthCallbackPage = lazy(() => import('./pages/auth/AuthCallbackPage'));
const SetPasswordPage = lazy(() => import('./pages/auth/SetPasswordPage'));
const AccountSwitchPage = lazy(() => import('./pages/auth/AccountSwitchPage'));
const InstallPage = lazy(() => import('./pages/InstallPage'));
const DeleteAccountPage = lazy(() => import('./pages/DeleteAccountPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Dados em cache durante 1 min: voltar a uma página mostra-a logo (e atualiza em segundo plano);
// sem pedidos novos só por mudar de janela.
const queryClient = new QueryClient({
  defaultOptions: {
    // gcTime longo: o que veio do aparelho (query-persist) não se perde antes de abrir a página.
    queries: { staleTime: 60_000, gcTime: 24 * 3600_000, refetchOnWindowFocus: false, retry: 1 },
  },
});
// O que se viu da última vez aparece logo; a versão nova chega em segundo plano.
restoreQueries(queryClient);
persistQueries(queryClient);

// Pré-visualização do Realize 2.0 com dados de exemplo: só em desenvolvimento.
const WorkspacePreview = import.meta.env.DEV
  ? lazy(() => import('./modules/workspace/preview/WorkspacePreview'))
  : null;

// Módulos do Realize 2.0 ainda por construir (página "Em construção").
// (o Webmail já tem o ecrã de escolha da caixa de correio)
const PLANNED_MODULES = ALL_MODULES.filter(module => !module.ready);

const App = () => (
  <GlobalErrorBoundary>
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        {/* Tema claro/escuro (chave igual à do script no index.html) */}
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          storageKey="rz.theme"
          disableTransitionOnChange
        >
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <AppManifestSync />
              <Suspense fallback={null}>
                <Routes>
                  {/* Public Routes */}
                  {/* Login único: colaboradores e admins; cada conta vai para a sua área */}
                  <Route path={ROUTES.AUTH.LOGIN} element={<LoginPage />} />
                  <Route path="/site" element={<Index />} />
                  <Route path="/instalar" element={<InstallPage />} />
                  <Route path="/politica-privacidade" element={<PrivacyPolicyPage />} />
                  <Route path="/cookies" element={<CookiesPolicyPage />} />
                  <Route path="/termos-condicoes" element={<TermsPage />} />
                  <Route path="/eliminar-conta" element={<DeleteAccountPage />} />

                  {/* Auth Callback */}
                  <Route path="/auth/callback" element={<AuthCallbackPage />} />
                  <Route path="/auth/set-password" element={<SetPasswordPage />} />
                  <Route path={ROUTES.AUTH.SWITCH} element={<AccountSwitchPage />} />

                  <Route path="/admin/login" element={<LoginAlias />} />
                  <Route path="/colaborador/login" element={<LoginAlias />} />

                  {/* Uma só estrutura para o Workspace e o admin: ao passar de /colaborador/…
                  para /admin/… (contas unificadas) o menu, as mensagens e a jornada ficam
                  montados — nada recarrega. As contas só de admin ficam no painel antigo. */}
                  <Route element={<AppShell />}>
                    {/* Admin: só administradores (as contas unificadas também) */}
                    <Route element={<AdminGate />}>
                      <Route element={<AdminPageFrame />}>
                        <Route path="/admin" element={<AdminDashboard />} />
                        <Route path="/admin/juridico" element={<LegalPage />} />
                        <Route path="/admin/empresas" element={<CompaniesPage />} />
                        <Route path="/admin/empresas/nova" element={<CompanyFormPage />} />
                        <Route path="/admin/empresas/:id" element={<CompanyFormPage />} />
                        {/* A Partilha entre empresas passou para a ficha de cada empresa (links antigos) */}
                        <Route path="/admin/partilha" element={<LegacySharingRedirect />} />
                        {/* Colaboradores vive em /colaborador/pessoas: no Workspace estes endereços
                        antigos levam lá; no painel de administração ficam as páginas de sempre */}
                        <Route
                          path="/admin/colaboradores"
                          element={<AdminEmployeesRoute page={<EmployeesPage />} />}
                        />
                        <Route
                          path="/admin/colaboradores/novo"
                          element={<AdminEmployeesRoute page={<EmployeeFormPage />} />}
                        />
                        <Route
                          path="/admin/colaboradores/:id"
                          element={<AdminEmployeesRoute page={<EmployeeFormPage />} />}
                        />
                        <Route path="/admin/calendario" element={<CalendarPage />} />
                        {/* Pedidos passou para Férias e Ausências (aba Pedidos) */}
                        <Route path="/admin/pedidos" element={<RequestsRedirect />} />
                        <Route
                          path="/admin/suporte"
                          element={<AdminSupportRoute page={<SupportTicketsPage />} />}
                        />
                        <Route path="/admin/acessos" element={<AccessesPage />} />
                        <Route
                          path="/admin/ponto"
                          element={<AdminTimeClockRoute page={<TimeClockAdminPage />} />}
                        />
                        {/* Documentos passou para Colaboradores (aprovar, importar recibos, validades) */}
                        <Route
                          path="/admin/documentos"
                          element={<Navigate to="/admin/colaboradores" replace />}
                        />
                        <Route path="/admin/financeiro" element={<FinancePage />} />
                        <Route path={ROUTES.ADMIN.BROADCASTS} element={<BroadcastsPage />} />
                        <Route path={ROUTES.ADMIN.MAIL_CLIENTS} element={<MailClientsPage />} />
                        <Route
                          path={ROUTES.ADMIN.PRIMAVERA_PENDING}
                          element={<PrimaveraPendingPage />}
                        />
                      </Route>
                    </Route>

                    {/* Definições: um só sítio. No Workspace os endereços antigos do admin levam a
                    /colaborador/definicoes; a conta só de admin abre-as no painel dela. */}
                    <Route
                      path="/admin/configuracoes/:section?"
                      element={
                        <AdminSettingsRoute
                          page={<SettingsLayout shell="admin" base={ROUTES.ADMIN.SETTINGS} />}
                        />
                      }
                    />

                    {/* Workspace (colaborador) */}
                    {/* O Messenger é a página inicial (briefing §2) */}
                    <Route path="/colaborador" element={<MessengerPage />} />
                    <Route path="/colaborador/perfil" element={<ProfilePage />} />
                    {/* Páginas atuais, sem alterações, até serem redesenhadas (Fase 3) */}
                    <Route path="/colaborador/pedidos" element={<AbsencesPage />} />
                    <Route path="/colaborador/tickets" element={<TicketsEntry />} />
                    {/* O antigo «Suporte» passou para Tickets (os avisos já enviados têm este endereço) */}
                    <Route path="/colaborador/suporte-equipa" element={<TicketsRedirect />} />
                    <Route path="/colaborador/documentos" element={<MyDocumentsPage />} />
                    <Route path="/colaborador/ponto" element={<MyTimeClockPage />} />
                    {/* Fase 2: Feed (com os avisos dos RH), colegas e apreciações */}
                    <Route path="/colaborador/feed" element={<FeedPage />} />
                    <Route
                      path="/colaborador/avisos"
                      element={<Navigate to="/colaborador/feed?filtro=comunicados" replace />}
                    />
                    <Route path="/colaborador/pessoas" element={<PeoplePage />} />
                    <Route
                      path="/colaborador/pessoas/:userId"
                      element={<ColleagueProfileEntry />}
                    />
                    {/* Ficha e criação de colaboradores dentro de Colaboradores: só para quem gere
                    colaboradores (os outros voltam ao Diretório). Os segmentos fixos ganham a :userId. */}
                    <Route element={<EmployeesAdminGate />}>
                      <Route
                        path="/colaborador/pessoas/ficha/:employeeId"
                        element={<PersonRecordPage />}
                      />
                    </Route>
                    <Route element={<EmployeesAdminGate requireCreate />}>
                      <Route path="/colaborador/pessoas/novo" element={<PersonRecordPage />} />
                    </Route>
                    <Route path="/colaborador/apreciacoes" element={<AppreciationsPage />} />
                    <Route path="/colaborador/email" element={<WebmailPage />} />
                    <Route path="/colaborador/tarefas" element={<TasksPage />} />
                    <Route path="/colaborador/calendario" element={<MyCalendarPage />} />
                    <Route path="/colaborador/organograma" element={<OrgChartPage />} />
                    <Route path="/colaborador/ai" element={<AiPage />} />
                    <Route
                      path="/colaborador/definicoes/:section?"
                      element={<SettingsLayout shell="employee" base={ROUTES.EMPLOYEE.SETTINGS} />}
                    />
                    {/* O antigo "Mais" passou para o Menu (telemóvel) e para as Definições */}
                    <Route
                      path="/colaborador/mais"
                      element={<Navigate to="/colaborador/definicoes" replace />}
                    />
                    {PLANNED_MODULES.map(module => (
                      <Route
                        key={module.key}
                        path={`/colaborador/${module.path}`}
                        element={<ModuleComingSoonPage moduleKey={module.key as ModuleKey} />}
                      />
                    ))}
                  </Route>

                  {WorkspacePreview && (
                    <Route
                      path="/dev/realize-2/*"
                      element={
                        <Suspense fallback={null}>
                          <WorkspacePreview />
                        </Suspense>
                      }
                    />
                  )}

                  {/* Registo de ponto por tag NFC: aberto pelo telemóvel ao encostar à tag.
                  Sem sessão → login do colaborador, que depois regressa aqui. */}
                  <Route
                    path="/ponto/nfc"
                    element={
                      <ProtectedRoute>
                        <RemountOnUserChange>
                          <WorkdayProvider>
                            <TimeClockNfcPage />
                          </WorkdayProvider>
                        </RemountOnUserChange>
                      </ProtectedRoute>
                    }
                  />

                  {/* Catch-all */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </AuthProvider>
  </GlobalErrorBoundary>
);

export default App;
