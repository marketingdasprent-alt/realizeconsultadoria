/** Campos mínimos de um cartão SIM para decidir se pode ir para uma atribuição. */
export interface AssignablePhone {
  id: string;
  company_id: string;
  employee_id: string | null;
}

interface AssignablePhoneOptions {
  /** Colaborador escolhido na atribuição. */
  employeeId?: string | null;
  /** Empresa do colaborador; os SIMs de outras empresas ficam de fora. */
  companyId?: string | null;
  /** SIMs que já pertencem à atribuição que se está a editar. */
  assignedPhoneIds?: readonly string[];
}

/**
 * Cartões SIM que se podem escolher no dropdown "Cartão SIM" de uma atribuição.
 *
 * Um SIM entra se estiver livre, se já for do próprio colaborador (atribuído na
 * "Lista de Cartões SIM") ou se já fizer parte desta atribuição. Quando a empresa
 * do colaborador é conhecida, só entram SIMs dessa empresa.
 */
export const filterAssignablePhones = <T extends AssignablePhone>(
  phones: readonly T[],
  { employeeId, companyId, assignedPhoneIds = [] }: AssignablePhoneOptions
): T[] =>
  phones.filter(phone => {
    if (assignedPhoneIds.includes(phone.id)) return true;
    if (companyId && phone.company_id !== companyId) return false;
    return !phone.employee_id || (!!employeeId && phone.employee_id === employeeId);
  });
