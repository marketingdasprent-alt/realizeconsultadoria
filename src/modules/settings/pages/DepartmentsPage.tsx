import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import DeleteConfirmDialog from '@/components/admin/DeleteConfirmDialog';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { usePersonAvatars } from '@/modules/admin/hooks/usePersonAvatars';
import { SettingsButton } from '../components/controls';
import {
  DepartmentBox,
  DepartmentMembers,
  type DepartmentActions,
} from '../components/departments/DepartmentColumn';
import { AssignDialog } from '../components/departments/AssignDialog';
import { NameDialog } from '../components/dialogs';
import { Empty, LoadError, SettingsPage, Skeleton } from '../components/primitives';
import { useDepartmentLeaders } from '../hooks/useDepartmentLeaders';
import { useChangeFunction, usePeople } from '../hooks/usePeople';
import { useTeamCatalog } from '../hooks/useTeamCatalog';
import { useSettings } from '../lib/context';
import { departmentChart } from '../lib/departments';
import { usageWarning } from '../lib/usage';

type Target = { id: string; name: string };
type OpenDialog = { kind: 'new' } | { kind: 'rename' | 'delete' | 'add'; target: Target } | null;

/** A base não deixa apagar um departamento que ainda tenha funções. */
const deleteWarning = (people: number | null, functions: number) => {
  if (functions > 0) {
    return `Ainda tem ${functions === 1 ? '1 função' : `${functions} funções`}: mude-as de departamento ou apague-as primeiro.`;
  }
  return usageWarning(people);
};

/** Definições → Departamentos: quem está em cada um e quem o lidera. */
const DepartmentsPage: React.FC = () => {
  const { base } = useSettings();
  const { isSuperAdmin, canExecuteTopic } = useAdminPermissions();
  const team = useTeamCatalog();
  const { people, canSee, ...peopleQuery } = usePeople();
  const leaders = useDepartmentLeaders();
  const photoOf = usePersonAvatars();
  const change = useChangeFunction();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);

  const chart = useMemo(
    () => departmentChart(team.departments, people, leaders.data ?? []),
    [team.departments, people, leaders.data]
  );
  const actions: DepartmentActions = {
    photoOf,
    canManage: isSuperAdmin,
    canAdd: canSee && canExecuteTopic('employees', 'edit'),
    onRename: target => setDialog({ kind: 'rename', target }),
    onDelete: target => setDialog({ kind: 'delete', target }),
    onAdd: target => setDialog({ kind: 'add', target }),
  };
  const isLoading = team.isLoading || peopleQuery.isLoading || leaders.isLoading;
  const isError = team.isError || peopleQuery.isError || leaders.isError;
  const deleting = dialog?.kind === 'delete' ? dialog.target : null;
  const functionCount = (id: string) =>
    team.positions.filter(position => position.departmentId === id).length;
  const usage = deleting ? team.usageOf('departments', deleting.name) : 0;

  return (
    <SettingsPage
      title="Departamentos"
      action={
        isSuperAdmin && (
          <SettingsButton tone="primary" icon={Plus} onClick={() => setDialog({ kind: 'new' })}>
            Novo departamento
          </SettingsButton>
        )
      }
    >
      <CompanyScopeNotice />
      {isLoading ? (
        <Skeleton rows={8} />
      ) : isError ? (
        <LoadError
          what="os departamentos"
          onRetry={() => {
            team.refetch();
            if (canSee) void peopleQuery.refetch();
            void leaders.refetch();
          }}
        />
      ) : team.departments.length === 0 ? (
        <Empty>Ainda não há departamentos.</Empty>
      ) : (
        <>
          {chart.board && (
            <div className="md:flex md:flex-col md:items-center">
              <DepartmentBox node={chart.board} actions={actions} className="w-full md:w-72" />
              <DepartmentMembers
                node={chart.board}
                actions={actions}
                className="w-full pb-3 md:w-72"
              />
              {chart.departments.length > 0 && (
                <span aria-hidden className="h-6 w-px bg-rz-line max-md:hidden" />
              )}
            </div>
          )}
          <ul className="grid gap-y-6 max-md:mt-6 md:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
            {chart.departments.map(node => (
              <li
                key={node.id}
                className="relative md:border-t md:border-rz-line md:px-2 md:pt-6 md:before:absolute md:before:left-1/2 md:before:top-0 md:before:h-6 md:before:w-px md:before:bg-rz-line"
              >
                <DepartmentBox node={node} actions={actions} />
                <DepartmentMembers node={node} actions={actions} />
              </li>
            ))}
          </ul>
          {chart.unassigned.length > 0 && (
            <p className="mt-8 border-t border-rz-line py-4 text-rz-muted">
              {chart.unassigned.length === 1
                ? '1 pessoa não está em nenhum destes departamentos.'
                : `${chart.unassigned.length} pessoas não estão em nenhum destes departamentos.`}{' '}
              <Link to={`${base}/pessoas`} className="text-rz-ink underline underline-offset-4">
                Ver pessoas
              </Link>
            </p>
          )}
        </>
      )}

      {dialog?.kind === 'new' && (
        <NameDialog
          title="Novo departamento"
          submitLabel="Criar"
          isPending={team.isSaving}
          onClose={close}
          onSubmit={async name => {
            if (await team.createDepartment(name)) close();
          }}
        />
      )}
      {dialog?.kind === 'rename' && (
        <NameDialog
          title="Mudar o nome do departamento"
          submitLabel="Guardar"
          initialName={dialog.target.name}
          isPending={team.isSaving}
          onClose={close}
          onSubmit={async name => {
            if (await team.rename('departments', dialog.target.id, name)) close();
          }}
        />
      )}
      {dialog?.kind === 'add' && (
        <AssignDialog
          department={dialog.target}
          people={people}
          positions={team.positions.filter(p => p.departmentId === dialog.target.id)}
          isAdminPosition={team.isAdminPosition}
          isAdminKnown={team.isSummaryReady}
          isPending={change.isPending}
          onClose={close}
          onSubmit={(person, position) =>
            change.mutate(
              {
                employeeId: person.id,
                name: person.name,
                position,
                department: dialog.target.name,
              },
              { onSuccess: close }
            )
          }
        />
      )}
      <DeleteConfirmDialog
        open={!!deleting}
        onOpenChange={isOpen => !isOpen && close()}
        title="Apagar departamento"
        description={deleteWarning(usage, deleting ? functionCount(deleting.id) : 0)}
        itemName={deleting?.name}
        onConfirm={async () => {
          if (deleting) await team.remove('departments', deleting.id);
          close();
        }}
        isLoading={team.isSaving}
      />
    </SettingsPage>
  );
};

export default DepartmentsPage;
