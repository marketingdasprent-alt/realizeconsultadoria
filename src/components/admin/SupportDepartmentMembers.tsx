import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useDepartmentMembers } from '@/modules/support/hooks/useDepartmentMembers';
import { useMemberEmails } from '@/modules/support/hooks/useMemberEmails';
import { AddMembers } from './support-members/AddMembers';
import { FichaLinks } from './support-members/FichaLinks';
import { MemberList } from './support-members/MemberList';

interface SupportDepartmentMembersProps {
  departmentId: string;
  departmentName: string;
}

/** Quem responde aos tickets de um departamento de suporte: ver, adicionar e remover pessoas. */
const SupportDepartmentMembers: React.FC<SupportDepartmentMembersProps> = ({
  departmentId,
  departmentName,
}) => {
  const { isSuperAdmin } = useAdminPermissions();
  const { roster, ...actions } = useDepartmentMembers(departmentId, departmentName);
  const emails = useMemberEmails(departmentId);

  if (roster.isLoading)
    return (
      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="A carregar" />
    );
  if (!roster.data)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 py-1 text-sm">
        <p className="text-destructive">Não foi possível carregar os membros.</p>
        <Button variant="outline" size="sm" onClick={() => void roster.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );

  const { members, links } = roster.data;
  // A BD só mostra a estes administradores as fichas das empresas deles: a lista pode não ser toda.
  const isPartial = !isSuperAdmin && links.length > 0;
  const countLeaving = (department: string) =>
    members.filter(
      member => !member.isManual && member.viaDepartments.every(name => name === department)
    ).length;
  return (
    <div className="max-w-2xl space-y-5 py-1">
      <div className="space-y-2">
        {isPartial && (
          <p className="text-sm text-muted-foreground">
            Esta lista só inclui, de quem entra pela ficha, as pessoas das empresas que administra.
            Pode haver mais gente a responder.
          </p>
        )}
        {members.length === 0 && isPartial ? (
          <p className="text-sm font-medium">Ninguém das suas empresas está em {departmentName}</p>
        ) : members.length === 0 ? (
          <>
            <p className="text-sm font-medium">{departmentName} ainda não tem membros</p>
            <p className="text-sm text-muted-foreground">
              Até adicionar alguém, só os administradores de cada empresa respondem a estes tickets.
            </p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium">
              {members.length === 1
                ? `1 pessoa responde aos tickets de ${departmentName}`
                : `${members.length} pessoas respondem aos tickets de ${departmentName}`}
            </p>
            <MemberList
              departmentName={departmentName}
              members={members}
              companyName={actions.companyName}
              canRemoveFicha={isSuperAdmin}
              emails={emails.data}
              isSavingEmail={actions.saveEmail.isPending}
              onPickEmail={(person, email) => actions.saveEmail.mutate({ ...person, email })}
              isRemoving={actions.remove.isPending}
              onRemove={person => actions.remove.mutate(person)}
            />
            {emails.isError && (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar os emails de notificação.
              </p>
            )}
          </>
        )}
      </div>

      <AddMembers
        departmentName={departmentName}
        memberIds={actions.memberIds}
        suggestions={actions.suggestions}
        companyName={actions.companyName}
        isAdding={actions.add.isPending}
        onAdd={(people, email) => actions.add.mutate({ people, email })}
      />

      <FichaLinks
        departmentName={departmentName}
        links={links}
        fichaDepartments={actions.fichaDepartments.data ?? []}
        isError={actions.fichaDepartments.isError}
        isBusy={actions.link.isPending || actions.unlink.isPending}
        countLeaving={countLeaving}
        isPartial={isPartial}
        onLink={department => actions.link.mutate(department)}
        onUnlink={department => actions.unlink.mutate(department)}
      />
    </div>
  );
};

export default SupportDepartmentMembers;
