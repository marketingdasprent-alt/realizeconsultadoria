import type { WorkspaceUser } from '@/modules/workspace/context/workspaceContext';
import type { EmployeeRecord } from '../components/employee/EmployeeGeneralTab';

/** A ficha de um colaborador no formato do perfil de colega (sem dados de RH). */
export const toColleagueProfile = (employee: EmployeeRecord): WorkspaceUser => ({
  userId: employee.user_id ?? '',
  employeeId: employee.id,
  companyId: employee.company_id,
  name: employee.name,
  email: employee.email,
  position: employee.position,
  department: employee.department,
  companyName: employee.companies?.name ?? null,
  phone: employee.phone,
  // A data de admissão só aparece no próprio perfil
  hireDate: null,
});

/** Marcas junto ao nome: quem já não está ativo e quem ainda não tem conta. */
export const personBadges = (employee: Pick<EmployeeRecord, 'is_active' | 'user_id'>): string[] => [
  ...(employee.is_active ? [] : ['Inativo']),
  ...(employee.user_id ? [] : ['Sem conta']),
];
