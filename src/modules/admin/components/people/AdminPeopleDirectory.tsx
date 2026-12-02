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
import { workspaceEmployeeRoutes } from '../../hooks/useEmployeeRoutes';
import { SCOPE_ALL, companyScope, groupScope } from '../../lib/companyScope';
import { mergePeople } from '../../lib/mergePeople';
import { AdminPersonCard } from './AdminPersonCard';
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
  const [department, setDepartment] = useState<string | null>(null);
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

  return (
    <WorkspacePage width={table ? 'full' : 'wide'}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold">Colaboradores</h1>
          {!table && (
            <p className="text-sm text-rz-muted">
              {active} {active === 1 ? 'ativo' : 'ativos'}
              {inactive > 0 ? ` · ${inactive} ${inactive === 1 ? 'inativo' : 'inativos'}` : ''}
              {scope.hasChoice ? ` · ${scope.label}` : ''}
              {people.isPlaceholderData ? ' · a atualizar' : ''}
            </p>
          )}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <PeopleViewSwitch value={view} onChange={changeView} />
          {!table && (
            <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-4 text-rz-muted ring-1 ring-rz-line focus-within:ring-rz-primary/40 sm:w-80 sm:flex-none">
              <Search className="h-4 w-4" />
              <input
                aria-label="Pesquisar colaboradores"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Nome, cargo ou departamento"
                className="w-full bg-transparent text-sm text-rz-ink outline-none"
              />
            </label>
          )}
          {canExecuteTopic('employees', 'create') && (
            <Button
              className="h-11 rounded-full"
              onClick={() => navigate(routes.create(newEmployeeCompanyId))}
            >
              <Plus className="h-4 w-4" /> Novo colaborador
            </Button>
          )}
        </div>
      </div>

      {scope.hasChoice && (
        <div
          role="group"
          aria-label="Empresa"
          className="scrollbar-hide mt-4 flex gap-2 overflow-x-auto"
        >
          {[
            { value: SCOPE_ALL, label: 'Todas as empresas' },
            ...scope.groups.map(group => ({ value: groupScope(group.id), label: group.name })),
            ...scope.companies.map(company => ({
              value: companyScope(company.id),
              label: company.name,
            })),
          ].map(option => (
            <button
              key={option.value}
              type="button"
              aria-pressed={scope.scope === option.value}
              onClick={() => scope.setScope(option.value)}
              className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold ${
                scope.scope === option.value
                  ? 'bg-rz-primary text-white'
                  : 'bg-white text-rz-muted ring-1 ring-rz-line'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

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

      {!table && departments.length > 1 && (
        <div className="scrollbar-hide mt-4 flex gap-2 overflow-x-auto">
          {[null, ...departments].map(dep => (
            <button
              key={dep ?? 'all'}
              type="button"
              aria-pressed={department === dep}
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

      {table ? (
        <Suspense fallback={<Loading />}>
          <AdminPeopleTable />
        </Suspense>
      ) : loading ? (
        <Loading />
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map(person => {
            const status =
              person.inChat && person.userId && messenger?.isOnline(person.userId)
                ? 'online'
                : undefined;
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
          })}
        </ul>
      )}
      {!table && !loading && visible.length === 0 && (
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
