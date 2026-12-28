import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import DeleteConfirmDialog from '@/components/admin/DeleteConfirmDialog';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { MovePositionDialog } from '@/modules/admin/components/settings/MovePositionDialog';
import { SettingsButton } from '../components/controls';
import { ConfirmDialog, NameDialog } from '../components/dialogs';
import { FunctionDetail } from '../components/functions/FunctionDetail';
import { FunctionList, type FunctionGroup } from '../components/functions/FunctionList';
import { Empty, LoadError, SettingsPage, Skeleton } from '../components/primitives';
import { useLeaveGuard } from '../hooks/useLeaveGuard';
import { useTeamCatalog } from '../hooks/useTeamCatalog';
import { usageWarning } from '../lib/usage';

type OpenDialog = 'new' | 'rename' | 'move' | 'delete' | null;

/** Definições → Funções e permissões: o que cada função pode ver e fazer. */
const FunctionsPage: React.FC = () => {
  const { isSuperAdmin } = useAdminPermissions();
  const team = useTeamCatalog();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [isDirty, setIsDirty] = useState(false);
  const guard = useLeaveGuard(isDirty);

  const groups: FunctionGroup[] = isSuperAdmin
    ? [
        {
          label: 'Administram',
          isAdmin: true,
          items: team.positions.filter(p => team.isAdminPosition(p.id)),
        },
        {
          label: 'Sem administração',
          isAdmin: false,
          items: team.positions.filter(p => !team.isAdminPosition(p.id)),
        },
      ]
    : [{ label: 'Funções', isAdmin: false, items: team.positions }];

  const wanted = params.get('f');
  const listed = groups.flatMap(g => g.items);
  const current = listed.find(p => p.id === wanted) ?? listed[0] ?? null;
  const department = team.departments.find(d => d.id === current?.departmentId) ?? null;
  const isLoading = team.isLoading || (isSuperAdmin && team.isSummaryLoading);
  const isError = team.isError || (isSuperAdmin && team.isSummaryError);
  const usage = current ? team.usageOf('job_positions', current.name) : 0;

  const open = useCallback(
    (id: string) => {
      setIsDirty(false);
      setParams({ f: id }, { replace: true });
    },
    [setParams]
  );
  // Sem função no endereço, fixa a primeira: a lista muda de ordem quando se liga o acesso.
  const firstId = !isLoading && !isError && !wanted ? current?.id : undefined;
  useEffect(() => {
    if (firstId) setParams({ f: firstId }, { replace: true });
  }, [firstId, setParams]);

  const select = (id: string) => {
    if (id === current?.id) return;
    if (isDirty) guard.ask(() => open(id));
    else open(id);
  };
  const close = () => setDialog(null);

  return (
    <SettingsPage
      title="Funções e permissões"
      action={
        isSuperAdmin && (
          <SettingsButton
            tone="primary"
            icon={Plus}
            onClick={() => setDialog('new')}
            disabled={isDirty}
          >
            Nova função
          </SettingsButton>
        )
      }
    >
      {isLoading ? (
        <Skeleton rows={10} />
      ) : isError ? (
        <LoadError what="as funções" onRetry={team.refetch} />
      ) : !current ? (
        <Empty>Ainda não há funções.</Empty>
      ) : (
        <div className="gap-10 md:grid md:grid-cols-[208px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)]">
          <FunctionList groups={groups} selectedId={current.id} onSelect={select} />
          <FunctionDetail
            key={current.id}
            position={current}
            departmentName={department?.name ?? null}
            peopleCount={usage}
            canManage={isSuperAdmin}
            onDirty={setIsDirty}
            onRename={() => setDialog('rename')}
            onMove={() => setDialog('move')}
            onDelete={() => setDialog('delete')}
          />
        </div>
      )}

      {dialog === 'new' && (
        <NameDialog
          title="Nova função"
          submitLabel="Criar"
          departments={team.departments}
          initialDepartmentId={department?.id}
          isPending={team.isSaving}
          onClose={close}
          onSubmit={async (name, departmentId) => {
            const id = await team.createPosition(name, departmentId);
            if (!id) return;
            close();
            open(id);
          }}
        />
      )}
      {dialog === 'rename' && current && (
        <NameDialog
          title="Mudar o nome da função"
          submitLabel="Guardar"
          initialName={current.name}
          isPending={team.isSaving}
          onClose={close}
          onSubmit={async name => {
            if (await team.rename('job_positions', current.id, name)) close();
          }}
        />
      )}
      <MovePositionDialog
        position={dialog === 'move' ? current : null}
        departments={team.departments}
        isPending={team.isSaving}
        onClose={close}
        onConfirm={async departmentId => {
          if (current && (await team.movePosition(current.id, departmentId))) close();
        }}
      />
      <DeleteConfirmDialog
        open={dialog === 'delete'}
        onOpenChange={isOpen => !isOpen && close()}
        title="Apagar função"
        description={usageWarning(usage)}
        itemName={current?.name}
        onConfirm={async () => {
          const next = listed.find(p => p.id !== current?.id);
          if (current && (await team.remove('job_positions', current.id))) {
            if (next) open(next.id);
            else setIsDirty(false);
          }
          close();
        }}
        isLoading={team.isSaving}
      />
      {guard.isAsking && (
        <ConfirmDialog
          title="Sair sem guardar?"
          description={`As alterações às permissões de ${current?.name ?? 'esta função'} perdem-se.`}
          confirmLabel="Sair sem guardar"
          onClose={guard.stay}
          onConfirm={guard.confirm}
        />
      )}
    </SettingsPage>
  );
};

export default FunctionsPage;
