import React, { useCallback, useMemo, useState } from 'react';
import { Loader2, Network, Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { compareText } from '@/lib/text';
import { cn } from '@/lib/utils';
import { useOptionalMessenger } from '@/modules/messenger/context/useMessengerApi';
import { WorkspacePage } from '@/modules/workspace/components/WorkspacePage';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { useCompanyScope } from '@/modules/admin/context/CompanyScopeContext';
import { useEmployeeRoutes } from '@/modules/admin/hooks/useEmployeeRoutes';
import {
  OrgCompanyChart,
  OrgHeadCard,
  type OrgCardProps,
  type OrgCompanySection,
} from '../components/OrgCompanyChart';
import { useDirectory } from '../hooks/useDirectory';
import {
  useDepartmentLeads,
  useMyGroupName,
  useOrgPeople,
  type OrgPerson,
} from '../hooks/useOrgPeople';
import { buildOrgChart, buildOrgTree, hasManagerChain } from '../lib/orgchart';

/** Resumo do cartão do grupo em «Todas». */
const allSummary = ({ chart, total }: OrgCompanySection, companies: number) => {
  const departments = chart.departments.length + (chart.board ? 1 : 0);
  return `${total} ${total === 1 ? 'pessoa' : 'pessoas'} · ${companies} empresas · ${departments} ${departments === 1 ? 'departamento' : 'departamentos'}`;
};

const CHIP =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ring-1 transition-colors';

/**
 * Organograma (briefing §6): empresa → direção → departamentos → pessoas. Com várias empresas (o
 * grupo da pessoa, ou a escolha do menu de um admin) mostra uma por baixo da outra, com filtro.
 */
const OrgChartPage: React.FC = () => {
  const { basePath, user, isPreview } = useWorkspace();
  const { byId, isLoading: directoryLoading } = useDirectory();
  // Admin com escolha de empresas no menu: o organograma é o dessa escolha (as fichas ativas com
  // conta); em «Todas as empresas», as que a base o deixa ler.
  const scope = useCompanyScope();
  const scopeMode = scope.hasChoice && !scope.isLoading;
  const scopeIds = scopeMode && scope.ids ? [...scope.ids].sort() : null;
  const scoped = useQuery({
    queryKey: ['org-chart-scope', scopeIds?.join(',') ?? 'all'],
    enabled: scopeMode,
    queryFn: async (): Promise<OrgPerson[]> => {
      if (scopeIds && !scopeIds.length) return [];
      let request = supabase
        .from('employees')
        .select('id, user_id, name, position, department, manager_id, company_id, companies(name)')
        .eq('is_active', true)
        .not('user_id', 'is', null);
      if (scopeIds) request = request.in('company_id', scopeIds);
      const { data, error } = await request;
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
          companyId: row.company_id,
          companyName: row.companies?.name ?? 'Empresa',
        }));
    },
  });
  // Os outros (e o admin de uma só empresa): a própria empresa e as empresas do mesmo grupo.
  const group = useOrgPeople(!scopeMode);
  const groupName = useMyGroupName(!scopeMode);
  const source = scopeMode ? scoped : isPreview ? null : group;
  const isLoading = source ? source.isLoading : directoryLoading;
  const messenger = useOptionalMessenger();
  const [query, setQuery] = useState('');
  // Coroa: quem lidera o departamento pelas funções. Se a leitura falhar, ninguém tem coroa.
  const leadsQuery = useDepartmentLeads();
  const leaders = useMemo(() => leadsQuery.data ?? [], [leadsQuery.data]);
  const [companyFilter, setCompanyFilter] = useState<string | null>(null);

  const people = useMemo<OrgPerson[]>(() => {
    if (source) return source.data ?? [];
    // Pré-visualização: as pessoas de exemplo (que não incluem o próprio utilizador).
    const company = { companyId: user.companyId, companyName: user.companyName || 'A empresa' };
    const list: OrgPerson[] = [...byId.values()].map(person => ({ ...person, ...company }));
    if (!byId.has(user.userId))
      list.push({
        userId: user.userId,
        employeeId: user.employeeId,
        name: user.name,
        position: user.position,
        department: user.department,
        email: user.email,
        ...company,
      });
    return list;
  }, [source, byId, user]);

  // Coroa na árvore pela chefia: quem lidera algum departamento.
  const leaderIds = useMemo(() => {
    const employeeIds = new Set(leaders.map(leader => leader.employeeId));
    return new Set(people.filter(p => employeeIds.has(p.employeeId)).map(p => p.userId));
  }, [leaders, people]);

  // Uma secção por empresa: a minha primeiro, depois por nome. Cada uma segue a chefia real, se
  // tiver o responsável direto preenchido, ou os departamentos.
  const sections = useMemo<OrgCompanySection[]>(() => {
    const byCompany = new Map<string, { name: string; people: OrgPerson[] }>();
    for (const person of people) {
      const entry = byCompany.get(person.companyId);
      if (entry) entry.people.push(person);
      else byCompany.set(person.companyId, { name: person.companyName, people: [person] });
    }
    return [...byCompany.entries()]
      .sort(([idA, a], [idB, b]) =>
        idA === user.companyId ? -1 : idB === user.companyId ? 1 : compareText(a.name, b.name)
      )
      .map(([id, entry]) => {
        const chart = buildOrgChart(entry.people, query, leaders);
        const tree = hasManagerChain(entry.people) ? buildOrgTree(entry.people, query) : null;
        return {
          id,
          name: entry.name,
          size: entry.people.length,
          chart,
          tree,
          total: tree ? tree.total : chart.total,
        };
      });
  }, [people, query, user.companyId, leaders]);

  const searching = !!query.trim();
  const many = sections.length > 1;
  const filter = sections.some(section => section.id === companyFilter) ? companyFilter : null;
  const shown = sections.filter(
    section => (!filter || section.id === filter) && (!searching || section.total > 0)
  );

  const groupTitle = (scopeMode ? scope.label : groupName.data) || 'O grupo';
  // Todas (com várias empresas): os departamentos de todas as empresas juntos.
  const allChart = useMemo<OrgCompanySection | null>(() => {
    if (!many || filter) return null;
    const chart = buildOrgChart(people, query, leaders);
    return {
      id: 'all',
      name: groupTitle,
      size: people.length,
      chart,
      tree: null,
      total: chart.total,
    };
  }, [many, filter, people, query, groupTitle, leaders]);
  const companyNames = useMemo(
    () => new Map(people.map(person => [person.userId, person.companyName])),
    [people]
  );
  const companyOf = useCallback((userId: string) => companyNames.get(userId), [companyNames]);

  const employeeRoutes = useEmployeeRoutes();
  // Com empresa escolhida no menu, quem não está no diretório (outra empresa) abre a ficha de admin:
  // o perfil de colega só conhece a própria empresa e o grupo.
  const profilePath = useCallback(
    (userId: string) => {
      if (userId === user.userId) return `${basePath}/perfil`;
      if (scopeMode && !byId.has(userId)) {
        const employeeId = scoped.data?.find(p => p.userId === userId)?.employeeId;
        if (employeeId) return employeeRoutes.record(employeeId);
      }
      return `${basePath}/pessoas/${userId}`;
    },
    [basePath, user.userId, scopeMode, byId, scoped.data, employeeRoutes]
  );
  const isOnline = useCallback(
    (userId: string) => userId === user.userId || !!messenger?.isOnline(userId),
    [messenger, user.userId]
  );
  const cardProps: OrgCardProps = {
    profilePath,
    isOnline,
    myUserId: user.userId,
    expanded: searching,
    leaderIds,
  };

  const subtitle = many
    ? 'Empresas, departamentos e equipas'
    : sections[0]?.tree
      ? 'Chefias e equipas da empresa'
      : 'Departamentos e equipas da empresa';

  return (
    <WorkspacePage>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold">Organograma</h1>
          <p className="text-sm text-rz-muted">{subtitle}</p>
        </div>
        <label className="flex h-11 w-full items-center gap-2 rounded-full bg-white px-4 text-rz-muted ring-1 ring-rz-line focus-within:ring-rz-primary/40 sm:w-80">
          <Search className="h-4 w-4" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Pessoa, cargo ou departamento"
            aria-label="Pesquisar no organograma"
            className="w-full bg-transparent text-sm text-rz-ink outline-none"
          />
        </label>
      </div>

      {isLoading ? (
        <Loader2
          role="status"
          aria-label="A carregar"
          className="mx-auto mt-12 h-7 w-7 animate-spin text-rz-primary"
        />
      ) : source?.isError ? (
        <div className="mt-12 flex flex-col items-center gap-2 text-center text-sm text-rose-700">
          <span>Não foi possível carregar o organograma.</span>
          <button
            type="button"
            onClick={() => void source.refetch()}
            className="font-semibold underline"
          >
            Tentar outra vez
          </button>
        </div>
      ) : sections.length === 0 ? (
        <p className="mt-12 text-center text-rz-muted">Ainda não há colaboradores para mostrar.</p>
      ) : (
        <div className="mt-6">
          {many && (
            <>
              <div
                role="group"
                aria-label="Filtrar por empresa"
                className="flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:justify-center md:overflow-visible"
              >
                {[{ id: null, name: 'Todas', size: people.length }, ...sections].map(item => {
                  const active = filter === item.id;
                  return (
                    <button
                      key={item.id ?? 'all'}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCompanyFilter(item.id)}
                      className={cn(
                        CHIP,
                        active
                          ? 'bg-rz-primary text-white ring-rz-primary'
                          : 'bg-white text-rz-ink ring-rz-line hover:bg-rz-primary-soft'
                      )}
                    >
                      {item.name}
                      <span className={active ? 'text-white/80' : 'text-rz-muted'}>
                        {item.size}
                      </span>
                    </button>
                  );
                })}
              </div>
              {filter && (
                <div className="mt-6">
                  <OrgHeadCard
                    icon={Network}
                    title={groupTitle}
                    summary={`${people.length} pessoas · ${sections.length} empresas`}
                  />
                </div>
              )}
            </>
          )}

          {allChart ? (
            // Todas: um só organograma por departamentos, com as pessoas de todas as empresas e a
            // empresa de cada uma numa etiqueta.
            <div className="mt-6">
              <OrgCompanyChart
                section={allChart}
                cardProps={cardProps}
                icon={Network}
                summary={allSummary(allChart, sections.length)}
                companyOf={companyOf}
              />
              {allChart.total === 0 && (
                <p className="mt-10 text-center text-rz-muted">Ninguém corresponde à pesquisa.</p>
              )}
            </div>
          ) : (
            <>
              <div className={cn('space-y-12', many && 'mt-8')}>
                {shown.map(section => (
                  <OrgCompanyChart key={section.id} section={section} cardProps={cardProps} />
                ))}
              </div>
              {shown.length === 0 && (
                <p className="mt-10 text-center text-rz-muted">Ninguém corresponde à pesquisa.</p>
              )}
            </>
          )}
        </div>
      )}
    </WorkspacePage>
  );
};

export default OrgChartPage;
