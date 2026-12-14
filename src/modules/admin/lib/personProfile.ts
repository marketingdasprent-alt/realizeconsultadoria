import type { WorkspaceUser } from '@/modules/workspace/context/workspaceContext';
import type { EmployeeRecord } from '../components/employee/EmployeeGeneralTab';

/**
 * A ficha de um colaborador no formato do perfil de colega (sem dados de RH). O email e o telefone
 * são só os da empresa atribuídos à pessoa; os pessoais da ficha nunca vão para o perfil.
 */
export const toColleagueProfile = (
  employee: EmployeeRecord,
  workContacts: { email: string | null; phone: string | null } = { email: null, phone: null }
): WorkspaceUser => ({
  userId: employee.user_id ?? '',
  employeeId: employee.id,
  companyId: employee.company_id,
  name: employee.name,
  email: workContacts.email ?? '',
  position: employee.position,
  department: employee.department,
  companyName: employee.companies?.name ?? null,
  phone: workContacts.phone,
  // A data de admissão só aparece no próprio perfil
  hireDate: null,
});

/** Marcas junto ao nome: quem já não está ativo e quem ainda não tem conta. */
export const personBadges = (employee: Pick<EmployeeRecord, 'is_active' | 'user_id'>): string[] => [
  ...(employee.is_active ? [] : ['Inativo']),
  ...(employee.user_id ? [] : ['Sem conta']),
];
