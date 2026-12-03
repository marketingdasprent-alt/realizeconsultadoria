import { useAuth } from '@/contexts/AuthContext';
import {
  adminEmployeeRoutes,
  workspaceEmployeeRoutes,
  type EmployeeRoutes,
} from '../lib/employeeRoutes';

// Reexportados: quem já os importa daqui continua a funcionar
export { adminEmployeeRoutes, workspaceEmployeeRoutes };
export type { EmployeeRoutes };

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
