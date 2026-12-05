import React, { useCallback, useMemo, useState } from 'react';
import { Building2, Loader2, Search } from 'lucide-react';
import type { DirectoryPerson } from '@/modules/messenger/types';
import { useOptionalMessenger } from '@/modules/messenger/context/useMessengerApi';
import { WorkspacePage } from '@/modules/workspace/components/WorkspacePage';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyScope } from '@/modules/admin/context/CompanyScopeContext';
import { useEmployeeRoutes } from '@/modules/admin/hooks/useEmployeeRoutes';
import { OrgDepartmentCard } from '../components/OrgDepartmentCard';
import { useDirectory } from '../hooks/useDirectory';
import { OrgTreeView } from '../components/OrgTreeView';
import { buildOrgChart, buildOrgTree, hasManagerChain } from '../lib/orgchart';

/** Linha vertical entre níveis (só em ecrãs largos, onde a árvore é horizontal). */
const Stem: React.FC = () => <div className="mx-auto hidden h-6 w-0.5 bg-rz-primary/25 md:block" />;

/** Organograma (briefing §6): empresa → direção → departamentos → pessoas. */
const OrgChartPage: React.FC = () => {
  const { basePath, user } = useWorkspace();
  const { byId, isLoading: directoryLoading } = useDirectory();
  // Admin com empresa ou grupo escolhido no menu: o organograma é o dessa escolha (as fichas
  // ativas com conta), e não o do diretório do chat, que só conhece a empresa da pessoa.
  const scope = useCompanyScope();
  // Só quem escolhe empresas no menu (admin de várias): os colaboradores só leem a própria ficha.
  const scopeIds = scope.hasChoice && scope.ids ? [...scope.ids].sort() : null;
  const scoped = useQuery({
    queryKey: ['org-chart-scope', scopeIds?.join(',') ?? 'all'],
    enabled: !!scopeIds && scopeIds.length > 0,
    queryFn: async (): Promise<DirectoryPerson[]> => {
      const { data, error } = await supabase
        .from('employees')
        .select('id, user_id, name, position, department, manager_id')
        .in('company_id', scopeIds ?? [])
        .eq('is_active', true);
      if (error) throw error;
      return (data ?? [])
        .filter(row => !!row.user_id)
        .map(row => ({
          userId: row.user_id as string,
          employeeId: row.id,
          name: row.name,
          position: row.position,
          department: row.department,
          email: null,
          managerEmployeeId: row.manager_id ?? null,
        }));
    },
  });
  const useScope = !!scopeIds && scopeIds.length > 0;
  const isLoading = useScope ? scoped.isLoading : directoryLoading;
  const messenger = useOptionalMessenger();
  const [query, setQuery] = useState('');

  // O diretório da pré-visualização não inclui o próprio utilizador.
  const people = useMemo<DirectoryPerson[]>(() => {
    if (useScope) return scoped.data ?? [];
    const list = [...byId.values()];
    if (!byId.has(user.userId))
      list.push({
        userId: user.userId,
        employeeId: user.employeeId,
        name: user.name,
        position: user.position,
        department: user.department,
        email: user.email,
      });
    return list;
  }, [byId, user, useScope, scoped.data]);
  // Com o responsável direto preenchido, o organograma segue a chefia real; sem ele, departamentos.
  const byChain = useMemo(() => hasManagerChain(people), [people]);
  const chart = useMemo(() => buildOrgChart(people, query), [people, query]);
  const tree = useMemo(
    () => (byChain ? buildOrgTree(people, query) : null),
    [byChain, people, query]
  );
  const searching = !!query.trim();

  const employeeRoutes = useEmployeeRoutes();
  // Com empresa escolhida no menu, quem não está no diretório (outra empresa) abre a ficha de admin:
  // o perfil de colega só conhece a empresa da própria ficha.
  const profilePath = useCallback(
    (userId: string) => {
      if (userId === user.userId) return `${basePath}/perfil`;
      if (useScope && !byId.has(userId)) {
        const employeeId = scoped.data?.find(p => p.userId === userId)?.employeeId;
        if (employeeId) return employeeRoutes.record(employeeId);
      }
      return `${basePath}/pessoas/${userId}`;
    },
    [basePath, user.userId, useScope, byId, scoped.data, employeeRoutes]
  );
  const isOnline = useCallback(
    (userId: string) => userId === user.userId || !!messenger?.isOnline(userId),
    [messenger, user.userId]
  );
  const cardProps = { profilePath, isOnline, myUserId: user.userId, expanded: searching };

  return (
    <WorkspacePage>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold">Organograma</h1>
          <p className="text-sm text-rz-muted">
            {byChain ? 'Chefias e equipas da empresa' : 'Departamentos e equipas da empresa'}
          </p>
        </div>
        <label className="flex h-11 w-full items-center gap-2 rounded-full bg-white px-4 text-rz-muted ring-1 ring-rz-line focus-within:ring-rz-primary/40 sm:w-80">
          <Search className="h-4 w-4" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Pessoa, cargo ou departamento"
            className="w-full bg-transparent text-sm text-rz-ink outline-none"
          />
        </label>
      </div>

      {isLoading ? (
        <Loader2 className="mx-auto mt-12 h-7 w-7 animate-spin text-rz-primary" />
      ) : useScope && scoped.isError ? (
        <div className="mt-12 flex flex-col items-center gap-2 text-center text-sm text-rose-700">
          <span>Não foi possível carregar o organograma.</span>
          <button
            type="button"
            onClick={() => void scoped.refetch()}
            className="font-semibold underline"
          >
            Tentar outra vez
          </button>
        </div>
      ) : (
        <div className="mt-6">
          <div className="mx-auto flex w-full max-w-sm items-center gap-3 rounded-[24px] bg-gradient-to-br from-rz-primary to-indigo-500 p-4 text-white shadow-rz-soft">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
              <Building2 className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-extrabold">
                {(useScope ? scope.label : user.companyName) || 'A empresa'}
              </span>
              <span className="block text-[12.5px] text-white/85">
                {tree
                  ? `${tree.total} pessoas · ${tree.roots.length} ${tree.roots.length === 1 ? 'chefia de topo' : 'chefias de topo'}`
                  : `${chart.total} pessoas · ${chart.departments.length + (chart.board ? 1 : 0)} departamentos`}
              </span>
            </span>
          </div>

          {tree && <OrgTreeView tree={tree} {...cardProps} />}

          {!tree && chart.board && (
            <>
              <Stem />
              <div className="mx-auto mt-4 w-full max-w-sm md:mt-0">
                <OrgDepartmentCard department={chart.board} board {...cardProps} />
              </div>
            </>
          )}

          {!tree && chart.departments.length > 0 && (
            <>
              <Stem />
              <div className="mt-4 overflow-x-auto pb-2 md:mt-0">
                <ul className="flex flex-col gap-4 md:mx-auto md:w-max md:flex-row md:gap-0">
                  {chart.departments.map(department => (
                    <li
                      key={department.name}
                      className="relative md:w-64 md:shrink-0 md:px-2.5 md:pt-6 md:before:absolute md:before:left-0 md:before:right-0 md:before:top-0 md:before:h-0.5 md:before:bg-rz-primary/25 md:after:absolute md:after:left-1/2 md:after:top-0 md:after:h-6 md:after:w-0.5 md:after:bg-rz-primary/25 md:first:before:left-1/2 md:last:before:right-1/2"
                    >
                      <OrgDepartmentCard department={department} {...cardProps} />
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {(tree ? tree.total : chart.total) === 0 && (
            <p className="mt-10 text-center text-rz-muted">Ninguém corresponde à pesquisa.</p>
          )}
        </div>
      )}
    </WorkspacePage>
  );
};

export default OrgChartPage;
