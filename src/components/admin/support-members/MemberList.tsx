import React, { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useSupportPeople } from '@/modules/support/hooks/useSupportPeople';
import type { DepartmentMember } from '@/modules/support/services/departmentMembersService';
import { MemberRow } from './MemberRow';

interface MemberListProps {
  departmentName: string;
  members: DepartmentMember[];
  companyName: (id: string | null) => string;
  /** Quem entra pela ficha só pode ser removido por quem vê as fichas de todas as empresas. */
  canRemoveFicha: boolean;
  /** Email de notificação por conta; undefined enquanto não se sabe. */
  emails: ReadonlyMap<string, string> | undefined;
  isSavingEmail: boolean;
  onPickEmail: (person: { userId: string; name: string }, email: string) => void;
  isRemoving: boolean;
  onRemove: (person: { userId: string; name: string }) => void;
}

/** Toda a gente que responde aos tickets do departamento, cada pessoa com «Remover». */
export const MemberList: React.FC<MemberListProps> = ({
  departmentName,
  members,
  companyName,
  canRemoveFicha,
  emails,
  isSavingEmail,
  onPickEmail,
  isRemoving,
  onRemove,
}) => {
  const people = useSupportPeople(members.map(member => member.user_id));
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  // Fica guardada ao fechar, para o texto não desaparecer durante a animação.
  const [toConfirm, setToConfirm] = useState<DepartmentMember | null>(null);

  const nameOf = (member: DepartmentMember) =>
    member.name ?? people.nameOf(member.user_id) ?? 'Conta sem ficha';
  const remove = (member: DepartmentMember) =>
    onRemove({ userId: member.user_id, name: nameOf(member) });
  const askOrRemove = (member: DepartmentMember) => {
    if (member.viaDepartments.length === 0) return remove(member);
    setToConfirm(member);
    setIsConfirmOpen(true);
  };

  return (
    <>
      <ul className="divide-y rounded-md border" aria-label={`Membros de ${departmentName}`}>
        {members.map(member => {
          const name = nameOf(member);
          const isFromFicha = member.viaDepartments.length > 0;
          const details = [
            companyName(member.company_id),
            isFromFicha ? `entra pela ficha: ${member.viaDepartments.join(', ')}` : '',
          ].filter(Boolean);
          return (
            <MemberRow
              key={member.user_id}
              userId={member.user_id}
              name={name}
              photo={people.photoOf(member.user_id)}
              details={details}
              email={emails && (emails.get(member.user_id) ?? null)}
              canRemove={!isFromFicha || canRemoveFicha}
              isRemoving={isRemoving}
              isSavingEmail={isSavingEmail}
              onRemove={() => askOrRemove(member)}
              onPickEmail={email => onPickEmail({ userId: member.user_id, name }, email)}
            />
          );
        })}
      </ul>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remover {toConfirm && nameOf(toConfirm)} de {departmentName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Esta pessoa entra aqui por ter «{toConfirm?.viaDepartments.join('», «')}» na ficha. Os
              colegas com o mesmo departamento continuam a responder, mas a entrada automática
              acaba: quem vier a ter esse departamento na ficha terá de ser adicionado aqui. A ficha
              não muda.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => toConfirm && remove(toConfirm)}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
