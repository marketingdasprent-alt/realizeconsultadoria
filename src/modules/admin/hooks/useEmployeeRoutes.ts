import { useAuth } from '@/contexts/AuthContext';
import { ROUTES } from '@/lib/constants';

/** Caminhos das páginas de colaboradores: a lista, a ficha de um colaborador e a criação. */
export interface EmployeeRoutes {
  readonly list: string;
  readonly record: (employeeId: string) => string;
  /** Com `companyId`, o colaborador novo já nasce nessa empresa. */
  readonly create: (companyId?: string | null) => string;
}

export const adminEmployeeRoutes: EmployeeRoutes = Object.freeze({
  list: ROUTES.ADMIN.EMPLOYEES,
  record: employeeId => `${ROUTES.ADMIN.EMPLOYEES}/${employeeId}`,
  create: companyId =>
    companyId
      ? `${ROUTES.ADMIN.EMPLOYEE_NEW}?empresa=${encodeURIComponent(companyId)}`
      : ROUTES.ADMIN.EMPLOYEE_NEW,
});

/** Páginas de colaboradores dentro do Workspace (Colaboradores → Diretório): ficha e criação. */
export const workspaceEmployeeRoutes: EmployeeRoutes = Object.freeze({
  list: '/colaborador/pessoas',
  record: employeeId => `/colaborador/pessoas/ficha/${employeeId}`,
  create: companyId =>
    companyId
      ? `/colaborador/pessoas/novo?empresa=${encodeURIComponent(companyId)}`
      : '/colaborador/pessoas/novo',
});

/**
 * Caminhos de navegação entre as páginas de colaboradores (voltar, abrir ficha, criar): no
 * Workspace (conta de colaborador, também com a de admin ligada) são os de Colaboradores; no painel
 * de administração, os de /admin. Devolve sempre um destes dois objetos: quem o usar em
 * dependências de hooks não provoca re-renders.
 */
export const useEmployeeRoutes = (): EmployeeRoutes => {
  const { role } = useAuth();
  return role === 'employee' ? workspaceEmployeeRoutes : adminEmployeeRoutes;
};
