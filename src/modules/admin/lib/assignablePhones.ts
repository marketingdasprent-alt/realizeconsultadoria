/** Campos mínimos de um cartão SIM para decidir se pode ir para uma atribuição. */
export interface AssignablePhone {
  id: string;
  employee_id: string | null;
}

interface AssignablePhoneOptions {
  /** Colaborador escolhido na atribuição. */
  employeeId?: string | null;
  /** SIMs que já pertencem à atribuição que se está a editar. */
  assignedPhoneIds?: readonly string[];
}

/**
 * Cartões SIM que se podem escolher no dropdown "Cartão SIM" de uma atribuição.
 *
 * Um SIM entra se estiver livre, se já for do próprio colaborador (atribuído na
 * "Lista de Cartões SIM") ou se já fizer parte desta atribuição. A empresa não conta:
 * um colaborador de uma empresa pode ficar com o SIM de outra.
 */
export const filterAssignablePhones = <T extends AssignablePhone>(
  phones: readonly T[],
  { employeeId, assignedPhoneIds = [] }: AssignablePhoneOptions
): T[] =>
  phones.filter(
    phone =>
      assignedPhoneIds.includes(phone.id) ||
      !phone.employee_id ||
      (!!employeeId && phone.employee_id === employeeId)
  );
