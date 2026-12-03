import React, { Suspense, lazy, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Plus, Search } from 'lucide-react';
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
import { ADMIN_PEOPLE_KEY, useAdminPeople } from '../../hooks/useAdminPeople';
import { useEmployeeAvatars } from '../../hooks/useEmployeeAvatars';
import { useEmployeeDeletion } from '../../hooks/useEmployeeDeletion';
import { workspaceEmployeeRoutes } from '../../lib/employeeRoutes';
import { mergePeople, type PersonEntry } from '../../lib/mergePeople';
import { AdminPersonCard } from './AdminPersonCard';
import { PeopleFilters } from './PeopleFilters';
import { AdminPersonContextMenu } from './AdminPersonContextMenu';
import { useAdminTheme } from '@/components/layout/useAdminTheme';
import { PeopleViewSwitch, type PeopleView } from './PeopleViewSwitch';

// A vista «Tabela» (a lista de gestão) carrega-se só quando se pede.
const AdminPeopleTable = lazy(() => import('./AdminPeopleTable'));

/**
 * Diretório para quem gere colaboradores: todas as fichas das empresas escolhidas no menu (também
 * inativas e sem conta, marcadas), com «Novo colaborador» e, no menu de contexto, «Eliminar…».
 * Quem não tem o módulo Colaboradores vê o Diretório de colegas.
 */
const Loading: React.FC = () => (
  <Loader2
    role="status"
    aria-label="A carregar"
    className="mx-auto mt-16 h-7 w-7 animate-spin text-rz-primary"
  />
);

type Permissions = ReturnType<typeof useAdminPermissions>;

const AdminPeopleDirectory: React.FC = () => {
  const permissions = useAdminPermissions();
  if (permissions.isLoading) return <Loading />;
  if (!permissions.canView('employees')) return <ColleaguesDirectory />;
  // O âmbito (empresa ou grupo) é o do menu da área de sessão (AppShell): aqui escolhe-se nos filtros.
  return <AdminDirectoryBody permissions={permissions} />;
};

const AdminDirectoryBody: React.FC<{ permissions: Permissions }> = ({ permissions }) => {
  const { user, basePath } = useWorkspace();
  const { canExecuteTopic, canExecuteTopicFor, scopeOf, teamEmployeeIds, ownEmployeeIds } =
    permissions;
  const scope = useCompanyScope();
  const { colleagues, isLoading: chatLoading } = useDirectory();
  const [params, setParams] = useSearchParams();
  const table = params.get('vista') === 'tabela';
  // O tema de administração entra com a tabela, sem esperar pelo código dela
  useAdminTheme(table);
  const people = useAdminPeople(!table);
  const avatarOf = useEmployeeAvatars();
  const messenger = useOptionalMessenger();
  const openChat = useOpenChat();
  const navigate = useNavigate();
  const deletion = useEmployeeDeletion();
  const routes = workspaceEmployeeRoutes;
  const [query, setQuery] = useState('');
  const [pickedDepartment, setDepartment] = useState<string | null>(null);
  const view: PeopleView = table ? 'tabela' : 'cartoes';
  const queryClient = useQueryClient();
  const changeView = (next: PeopleView) => {
    if (next === view) return;
    // Os cartões leem de novo (a tabela pode ter mudado fichas) e a tabela deixa os seus filtros
    if (next === 'cartoes') queryClient.invalidateQueries({ queryKey: [...ADMIN_PEOPLE_KEY] });
    setParams(
      previous => {
        const copy = new URLSearchParams(previous);
        if (next === 'tabela') {
          copy.set('vista', 'tabela');
        } else {
          for (const key of ['vista', 'q', 'status', 'empresa', 'aniversarios', 'acesso']) {
            copy.delete(key);
          }
        }
        return copy;
      },
      { replace: true }
    );
  };

  // Na tabela, o filtro de empresa da própria tabela (?empresa=) também vale para «Novo colaborador»
  const tableCompany = params.get('empresa');
  const newEmployeeCompanyId =
    scope.singleCompanyId ??
    (table && scope.companies.some(company => company.id === tableCompany) ? tableCompany : null);
  const teamOnly = scopeOf('employees', 'view') === 'team';
  const ownIds = useMemo(() => new Set(ownEmployeeIds), [ownEmployeeIds]);
  // Enquanto as fichas chegam (ou se falharem), os colegas do chat, como o Diretório de sempre
  const entries = useMemo(
    () =>
      mergePeople({
        employees: people.data ?? [],
        chatPeople: colleagues,
        selfUserId: user.userId,
        scopeIds: scope.ids,
        teamOnly,
        teamEmployeeIds,
        ownEmployeeIds: ownIds,
        viewerCompanyId: user.companyId,
      }),
    [
      people.data,
      colleagues,
      user.userId,
      user.companyId,
      scope.ids,
      teamOnly,
      teamEmployeeIds,
      ownIds,
    ]
  );

  const labels = useMemo(() => canonicalLabels(entries.map(p => p.department)), [entries]);
  const departments = useMemo(() => [...labels.values()].sort(compareText), [labels]);
  // Um departamento que deixou de existir (outra empresa escolhida) não fica a filtrar escondido
  const department =
    pickedDepartment && departments.some(dep => sameText(dep, pickedDepartment))
      ? pickedDepartment
      : null;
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
  // Só há «a carregar» quando nem as fichas nem os colegas do chat chegaram
  const loading = people.isPending && !people.isError && (chatLoading || entries.length === 0);
  const active = entries.length - inactive;

  const activeVisible = visible.filter(p => p.isActive);
  const inactiveVisible = visible.filter(p => !p.isActive);

  const renderCard = (person: PersonEntry) => {
    const status =
      person.inChat && person.userId && messenger?.isOnline(person.userId) ? 'online' : undefined;
    const message = () => person.userId && openChat(person.userId);
    // Sem ficha lida (só se vê o próprio): o perfil de colega, como sempre, sem menu de gestão
    const recordPath = person.hasRecord
      ? routes.record(person.employeeId)
      : `${basePath}/pessoas/${person.userId}`;
    return (
      <AdminPersonContextMenu
        key={person.employeeId}
        person={person}
        recordPath={recordPath}
        disabled={!person.hasRecord}
        onOpenRecord={() => navigate(recordPath)}
        onMessage={message}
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
          status={status}
          showCompany={showCompany}
          onMessage={message}
        />
      </AdminPersonContextMenu>
    );
  };

  return (
    <WorkspacePage width="full" className={table ? undefined : 'max-w-[1800px]'}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Colaboradores</h1>
          {!table && (
            <p className="mt-1 text-sm text-rz-muted">
              {active} {active === 1 ? 'ativo' : 'ativos'}
              {inactive > 0 ? ` · ${inactive} ${inactive === 1 ? 'inativo' : 'inativos'}` : ''}
              {scope.hasChoice ? ` · ${scope.label}` : ''}
              {people.isPlaceholderData ? ' · a atualizar' : ''}
            </p>
          )}
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          {!table && (
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-4 text-rz-muted ring-1 ring-rz-line focus-within:ring-2 focus-within:ring-rz-primary/40 sm:w-72 sm:flex-none">
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <input
                aria-label="Pesquisar colaboradores"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Nome, cargo ou departamento"
                className="w-full bg-transparent text-sm text-rz-ink outline-none placeholder:text-rz-muted"
              />
            </label>
          )}
          {canExecuteTopic('employees', 'create') && (
            <Button
              className="h-10 w-10 shrink-0 rounded-full px-0 sm:w-auto sm:px-4"
              onClick={() => navigate(routes.create(newEmployeeCompanyId))}
            >
              <Plus className="h-4 w-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">Novo colaborador</span>
            </Button>
          )}
        </div>
      </header>

      <PeopleFilters
        departments={table ? [] : departments}
        department={table ? null : department}
        onDepartmentChange={setDepartment}
        viewSwitch={<PeopleViewSwitch value={view} onChange={changeView} />}
      />

      {!table && people.isError && !people.data && (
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

      {table ? (
        <Suspense fallback={<Loading />}>
          <AdminPeopleTable />
        </Suspense>
      ) : loading ? (
        <Loading />
      ) : (
        <>
          {activeVisible.length > 0 && (
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {activeVisible.map(renderCard)}
            </ul>
          )}
          {inactiveVisible.length > 0 && (
            <section aria-labelledby="pessoas-inativas" className="mt-10">
              <h2 id="pessoas-inativas" className="text-[15px] font-bold text-rz-muted">
                Inativos · {inactiveVisible.length}
              </h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {inactiveVisible.map(renderCard)}
              </ul>
            </section>
          )}
          {visible.length === 0 && (
            <div className="mt-6 rounded-2xl bg-white px-6 py-12 text-center ring-1 ring-rz-line">
              <p className="font-semibold">Nenhum colega encontrado</p>
              <p className="mt-1 text-sm text-rz-muted">
                {query || department
                  ? 'Experimente outro nome ou outro departamento.'
                  : 'Ainda não há fichas para mostrar.'}
              </p>
            </div>
          )}
        </>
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
