import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Plus, Search } from 'lucide-react';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import DeleteConfirmDialog from '@/components/admin/DeleteConfirmDialog';
import { Button } from '@/components/ui/button';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { canonicalLabels, compareText, matchesText, sameText } from '@/lib/text';
import { useOptionalMessenger } from '@/modules/messenger/context/useMessengerApi';
import { ColleaguesDirectory } from '@/modules/social/components/ColleaguesDirectory';
import { useDirectory } from '@/modules/social/hooks/useDirectory';
import { useOpenChat } from '@/modules/social/hooks/useOpenChat';
import { WorkspacePage } from '@/modules/workspace/components/WorkspacePage';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { useCompanyScope } from '../../context/CompanyScopeContext';
import { useAdminPeople } from '../../hooks/useAdminPeople';
import { useEmployeeAvatars } from '../../hooks/useEmployeeAvatars';
import { useEmployeeDeletion } from '../../hooks/useEmployeeDeletion';
import { workspaceEmployeeRoutes } from '../../hooks/useEmployeeRoutes';
import { mergePeople, peopleFromChat } from '../../lib/mergePeople';
import { AdminPersonCard } from './AdminPersonCard';
import { AdminPersonContextMenu } from './AdminPersonContextMenu';

/**
 * Diretório para quem gere colaboradores: todas as fichas das empresas escolhidas no menu (também
 * inativas e sem conta, marcadas), com «Novo colaborador» e, no menu de contexto, «Eliminar…».
 * Quem não tem o módulo Colaboradores vê o Diretório de colegas.
 */
const AdminPeopleDirectory: React.FC = () => {
  const permissions = useAdminPermissions();
  if (permissions.isLoading) {
    return <Loader2 className="mx-auto mt-16 h-7 w-7 animate-spin text-rz-primary" />;
  }
  if (!permissions.canView('employees')) return <ColleaguesDirectory />;
  return <AdminDirectoryBody />;
};

const AdminDirectoryBody: React.FC = () => {
  const { user } = useWorkspace();
  const { canExecuteTopic, canExecuteTopicFor, scopeOf, teamEmployeeIds } = useAdminPermissions();
  const scope = useCompanyScope();
  const { colleagues, isLoading: chatLoading } = useDirectory();
  const people = useAdminPeople(true);
  const avatarOf = useEmployeeAvatars();
  const messenger = useOptionalMessenger();
  const openChat = useOpenChat();
  const navigate = useNavigate();
  const deletion = useEmployeeDeletion();
  const routes = workspaceEmployeeRoutes;
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState<string | null>(null);

  const teamOnly = scopeOf('employees', 'view') === 'team';
  // Enquanto as fichas chegam (ou se falharem), os colegas do chat, como o Diretório de sempre
  const entries = useMemo(
    () =>
      people.data
        ? mergePeople({
            employees: people.data,
            chatPeople: colleagues,
            selfUserId: user.userId,
            scopeIds: scope.ids,
            teamOnly,
            teamEmployeeIds,
          })
        : peopleFromChat(colleagues),
    [people.data, colleagues, user.userId, scope.ids, teamOnly, teamEmployeeIds]
  );

  const labels = useMemo(() => canonicalLabels(entries.map(p => p.department)), [entries]);
  const departments = useMemo(() => [...labels.values()].sort(compareText), [labels]);
  const visible = useMemo(
    () =>
      entries.filter(
        p =>
          (!department || sameText(p.department, department)) &&
          matchesText(query, p.name, p.position, p.department, p.companyName)
      ),
    [entries, department, query]
  );
  const inactive = entries.filter(p => !p.isActive).length;
  const showCompany = new Set(entries.map(p => p.companyId).filter(Boolean)).size > 1;
  const loading = people.isLoading && chatLoading;

  return (
    <WorkspacePage>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold">Colaboradores</h1>
          <p className="text-sm text-rz-muted">
            {entries.length - inactive} ativos
            {inactive > 0 ? ` · ${inactive} inativos` : ''}
            {scope.label && scope.hasChoice ? ` · ${scope.label}` : ''}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-4 text-rz-muted ring-1 ring-rz-line focus-within:ring-rz-primary/40 sm:w-80 sm:flex-none">
            <Search className="h-4 w-4" />
            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Nome, cargo ou departamento"
              className="w-full bg-transparent text-sm text-rz-ink outline-none"
            />
          </label>
          {canExecuteTopic('employees', 'create') && (
            <Button
              className="h-11 rounded-full"
              onClick={() => navigate(routes.create(scope.singleCompanyId))}
            >
              <Plus className="h-4 w-4" /> Novo colaborador
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4 empty:hidden">
        <CompanyScopeNotice />
      </div>

      {people.isError && !people.data && (
        <p role="alert" className="mt-4 text-sm text-rz-muted">
          Não foi possível carregar os inativos e as pessoas sem conta. Só se mostram os colegas
          ativos.{' '}
          <button
            type="button"
            onClick={() => people.refetch()}
            className="font-semibold underline"
          >
            Tentar outra vez
          </button>
        </p>
      )}

      {departments.length > 1 && (
        <div className="scrollbar-hide mt-4 flex gap-2 overflow-x-auto">
          {[null, ...departments].map(dep => (
            <button
              key={dep ?? 'all'}
              type="button"
              onClick={() => setDepartment(dep)}
              className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold ${
                department === dep
                  ? 'bg-rz-ink text-white'
                  : 'bg-white text-rz-muted ring-1 ring-rz-line'
              }`}
            >
              {dep ?? 'Todos'}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <Loader2 className="mx-auto mt-12 h-7 w-7 animate-spin text-rz-primary" />
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map(person => {
            const recordPath = routes.record(person.employeeId);
            return (
              <AdminPersonContextMenu
                key={person.employeeId}
                person={person}
                recordPath={recordPath}
                onOpenRecord={() => navigate(recordPath)}
                onMessage={() => person.userId && openChat(person.userId)}
                onDelete={
                  !person.isSelf && canExecuteTopicFor('employees', 'delete', person.employeeId)
                    ? () => deletion.setTarget({ employeeId: person.employeeId, name: person.name })
                    : undefined
                }
              >
                <AdminPersonCard
                  person={person}
                  to={recordPath}
                  avatarSrc={avatarOf(person.userId)}
                  status={
                    person.inChat && person.userId
                      ? messenger?.isOnline(person.userId)
                        ? 'online'
                        : undefined
                      : undefined
                  }
                  showCompany={showCompany}
                  onMessage={() => person.userId && openChat(person.userId)}
                />
              </AdminPersonContextMenu>
            );
          })}
        </ul>
      )}
      {!loading && visible.length === 0 && (
        <p className="mt-10 text-center text-rz-muted">Nenhum colega encontrado.</p>
      )}

      <DeleteConfirmDialog
        open={!!deletion.target}
        onOpenChange={open => !open && deletion.setTarget(null)}
        title="Eliminar colaborador"
        description="Tem a certeza que deseja eliminar este colaborador?"
        itemName={deletion.target?.name}
        onConfirm={deletion.confirm}
        isLoading={deletion.isDeleting}
      />
    </WorkspacePage>
  );
};

export default AdminPeopleDirectory;
