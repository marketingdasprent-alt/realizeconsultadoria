import React from 'react';
import { Building2, type LucideIcon } from 'lucide-react';
import type { OrgChart, OrgTree } from '../lib/orgchart';
import { OrgDepartmentCard } from './OrgDepartmentCard';
import { OrgTreeView } from './OrgTreeView';

/** Linha vertical entre níveis (só em ecrãs largos, onde a árvore é horizontal). */
export const OrgStem: React.FC = () => (
  <div className="mx-auto hidden h-6 w-0.5 bg-rz-primary/25 md:block" />
);

/** Cartão do topo: a empresa (ou o grupo) com o resumo. */
export const OrgHeadCard: React.FC<{ title: string; summary: string; icon?: LucideIcon }> = ({
  title,
  summary,
  icon: Icon = Building2,
}) => (
  <div className="mx-auto flex w-full max-w-sm items-center gap-3 rounded-[24px] bg-gradient-to-br from-rz-primary to-indigo-500 p-4 text-white shadow-rz-soft">
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
      <Icon className="h-6 w-6" aria-hidden />
    </span>
    <span className="min-w-0">
      <span className="block truncate text-[16px] font-extrabold" title={title}>
        {title}
      </span>
      <span className="block text-[12.5px] text-white/85">{summary}</span>
    </span>
  </div>
);

export interface OrgCardProps {
  profilePath: (userId: string) => string;
  isOnline: (userId: string) => boolean;
  myUserId: string;
  expanded: boolean;
}

/** Organograma de uma empresa já montado (pela chefia, se houver, senão por departamentos). */
export interface OrgCompanySection {
  id: string;
  name: string;
  /** Pessoas da empresa (sem pesquisa). */
  size: number;
  chart: OrgChart;
  tree: OrgTree | null;
  total: number;
}

export const orgSummary = ({ chart, tree }: Pick<OrgCompanySection, 'chart' | 'tree'>) =>
  tree
    ? `${tree.total} pessoas · ${tree.roots.length} ${tree.roots.length === 1 ? 'chefia de topo' : 'chefias de topo'}`
    : `${chart.total} pessoas · ${chart.departments.length + (chart.board ? 1 : 0)} departamentos`;

/**
 * Uma empresa do organograma: o cartão da empresa e, por baixo, a chefia ou os departamentos.
 * Em coluna (`column`, no organograma do grupo todo) os departamentos ficam um por baixo do outro.
 */
export const OrgCompanyChart: React.FC<{
  section: OrgCompanySection;
  cardProps: OrgCardProps;
  column?: boolean;
}> = ({ section, cardProps, column = false }) => {
  const { chart, tree } = section;
  const departments = chart.board ? [chart.board, ...chart.departments] : chart.departments;
  return (
    <section aria-label={section.name}>
      <OrgHeadCard title={section.name} summary={orgSummary(section)} />

      {tree && <OrgTreeView tree={tree} {...cardProps} />}

      {!tree && column && departments.length > 0 && (
        <>
          <OrgStem />
          <ul className="mt-4 flex flex-col gap-4 md:mt-0">
            {departments.map(department => (
              <li key={department.name}>
                <OrgDepartmentCard
                  department={department}
                  board={department === chart.board}
                  {...cardProps}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {!tree && !column && chart.board && (
        <>
          <OrgStem />
          <div className="mx-auto mt-4 w-full max-w-sm md:mt-0">
            <OrgDepartmentCard department={chart.board} board {...cardProps} />
          </div>
        </>
      )}

      {!tree && !column && chart.departments.length > 0 && (
        <>
          <OrgStem />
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
    </section>
  );
};
