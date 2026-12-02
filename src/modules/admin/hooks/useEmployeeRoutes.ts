import { ROUTES } from '@/lib/constants';

/** Caminhos das páginas de colaboradores: a lista, a ficha de um colaborador e a criação. */
export interface EmployeeRoutes {
  list: string;
  record: (employeeId: string) => string;
  /** Com `companyId`, o colaborador novo já nasce nessa empresa. */
  create: (companyId?: string | null) => string;
}

export const adminEmployeeRoutes: EmployeeRoutes = {
  list: ROUTES.ADMIN.EMPLOYEES,
  record: employeeId => `${ROUTES.ADMIN.EMPLOYEES}/${employeeId}`,
  create: companyId =>
    companyId
      ? `${ROUTES.ADMIN.EMPLOYEE_NEW}?empresa=${encodeURIComponent(companyId)}`
      : ROUTES.ADMIN.EMPLOYEE_NEW,
};

/**
 * Único sítio que sabe onde vivem as páginas de colaboradores. Hoje são sempre as da área de
 * admin; quando as páginas passarem para o Workspace, só este hook muda.
 */
export const useEmployeeRoutes = (): EmployeeRoutes => adminEmployeeRoutes;
