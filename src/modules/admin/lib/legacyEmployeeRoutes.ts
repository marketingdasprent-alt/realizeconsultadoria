import { ROUTES } from '@/lib/constants';
import { workspaceEmployeeRoutes } from '../hooks/useEmployeeRoutes';

/**
 * Traduz um endereço antigo de colaboradores (`/admin/colaboradores…`) no equivalente do Workspace
 * (`/colaborador/pessoas…`), mantendo `?…` e `#…` (separador, empresa, filtros da lista).
 * Devolve `null` se o endereço não for um dos antigos.
 *
 * - lista → Diretório na vista «Tabela» (a lista de gestão, com os mesmos filtros)
 * - `/novo` → criação
 * - `/:id` → ficha
 */
export const workspaceEmployeeTarget = (
  pathname: string,
  search: string,
  hash: string
): string | null => {
  const base = ROUTES.ADMIN.EMPLOYEES;
  // O router casa as rotas sem distinguir maiúsculas (/admin/Colaboradores/NOVO): aqui também
  const lower = pathname.toLowerCase();
  if (lower !== base && !lower.startsWith(`${base}/`)) return null;
  const rest = pathname.slice(base.length).replace(/^\/+|\/+$/g, '');

  if (rest === '') {
    const params = new URLSearchParams(search);
    params.set('vista', 'tabela');
    return `${workspaceEmployeeRoutes.list}?${params.toString()}${hash}`;
  }
  if (rest.includes('/')) return null;
  if (rest.toLowerCase() === 'novo') return `${workspaceEmployeeRoutes.create()}${search}${hash}`;
  return `${workspaceEmployeeRoutes.record(rest)}${search}${hash}`;
};
