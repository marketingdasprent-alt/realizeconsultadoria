import { compareText } from '@/lib/text';
import type { DirectoryPerson } from '@/modules/messenger/types';
import type { DirectoryEmployee } from '../services/employeeService';
import { filterByScope } from './companyScope';

/** Uma ficha no Diretório de administração. A chave é sempre `employeeId` (uma conta pode ter várias fichas). */
export interface PersonEntry {
  employeeId: string;
  userId: string | null;
  name: string;
  position: string | null;
  department: string | null;
  companyId: string | null;
  companyName: string | null;
  isActive: boolean;
  /** Tem conta (user_id). */
  hasAccount: boolean;
  isSelf: boolean;
  /** Está no diretório de colegas do chat: só então há Mensagem e presença. */
  inChat: boolean;
}

interface MergeInput {
  employees: readonly DirectoryEmployee[];
  /** Colegas do diretório do chat (ativos, com conta, da empresa de quem vê). */
  chatPeople: readonly DirectoryPerson[];
  selfUserId: string;
  /** Empresas escolhidas no menu (null = todas). */
  scopeIds: Set<string> | null;
  /** «Ver colaboradores» limitado à equipa. */
  teamOnly: boolean;
  teamEmployeeIds: ReadonlySet<string>;
  /** Fichas do próprio (conta unificada): nunca saem do alcance de equipa e contam como «eu». */
  ownEmployeeIds?: ReadonlySet<string>;
}

const byName = (a: PersonEntry, b: PersonEntry) => compareText(a.name, b.name);

/**
 * Junta as fichas (que mandam, uma por `employeeId`) com os colegas do chat (que só dizem se há
 * Mensagem). Respeita a empresa ou grupo escolhido e, com alcance de equipa, só quem está abaixo na
 * chefia. O próprio entra marcado como `isSelf`.
 */
export const mergePeople = ({
  employees,
  chatPeople,
  selfUserId,
  scopeIds,
  teamOnly,
  teamEmployeeIds,
  ownEmployeeIds,
}: MergeInput): PersonEntry[] => {
  const inChat = new Set(chatPeople.map(person => person.employeeId));
  const seen = new Set<string>();
  const unique = employees.filter(employee => {
    if (seen.has(employee.id)) return false;
    seen.add(employee.id);
    return true;
  });
  return filterByScope(unique, scopeIds, employee => employee.company_id)
    .filter(
      employee => !teamOnly || teamEmployeeIds.has(employee.id) || ownEmployeeIds?.has(employee.id)
    )
    .map(
      (employee): PersonEntry => ({
        employeeId: employee.id,
        userId: employee.user_id,
        name: employee.name,
        position: employee.position,
        department: employee.department,
        companyId: employee.company_id,
        companyName: employee.companies?.name ?? null,
        isActive: employee.is_active,
        hasAccount: !!employee.user_id,
        isSelf:
          (!!employee.user_id && employee.user_id === selfUserId) ||
          !!ownEmployeeIds?.has(employee.id),
        inChat: inChat.has(employee.id),
      })
    )
    .sort(byName);
};

/** Enquanto as fichas carregam: os colegas do chat, como o Diretório de sempre. */
export const peopleFromChat = (chatPeople: readonly DirectoryPerson[]): PersonEntry[] =>
  chatPeople
    .map(
      (person): PersonEntry => ({
        employeeId: person.employeeId,
        userId: person.userId,
        name: person.name,
        position: person.position,
        department: person.department,
        companyId: null,
        companyName: null,
        isActive: true,
        hasAccount: true,
        isSelf: false,
        inChat: true,
      })
    )
    .sort(byName);
