import { useState } from 'react';
import { Network, Search } from 'lucide-react';
import DeleteConfirmDialog from '@/components/admin/DeleteConfirmDialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  useCatalog,
  useCatalogUsage,
  usePositionAdminSummary,
  usePositions,
} from '../../hooks/useCatalog';
import { FunctionPermissionsDialog } from './FunctionPermissionsDialog';
import { MovePositionDialog } from './MovePositionDialog';
import { DepartmentList } from './team/DepartmentList';
import { DepartmentDetail } from './team/DepartmentDetail';
import { PositionRow } from './team/PositionRow';
import { UNASSIGNED, filterTeam } from './team/filterTeam';
import { errorText } from './team/teamText';
import type { CatalogItem, CatalogKind, PositionItem } from '../../services/catalogService';

/**
 * Configurações → Equipa: departamentos à esquerda e, à direita, as funções do departamento
 * escolhido numa tabela (docs/departamentos-funcoes.md). No telemóvel, uma coluna de cada vez.
 */
export const DepartmentsManager = () => {
  const { toast } = useToast();
  const departments = useCatalog('departments');
  const positionsCatalog = useCatalog('job_positions');
  const positions = usePositions();
  const { data: departmentUsage } = useCatalogUsage('departments');
  const { data: positionUsage } = useCatalogUsage('job_positions');
  const adminSummary = usePositionAdminSummary();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [permissionsOf, setPermissionsOf] = useState<CatalogItem | null>(null);
  const [moving, setMoving] = useState<PositionItem | null>(null);
  const [deleting, setDeleting] = useState<{ kind: CatalogKind; item: CatalogItem } | null>(null);

  const fail = (title: string, error: unknown) =>
    toast({ title, description: errorText(error), variant: 'destructive' });

  const run = async (title: string, action: () => Promise<unknown>) => {
    try {
      await action();
      return true;
    } catch (error: unknown) {
      fail(title, error);
      return false;
    }
  };

  const view = filterTeam(departments.items, positions.items, query);
  const ids = [...view.departments.map(d => d.id), ...(view.unassigned.length ? [UNASSIGNED] : [])];
  const current = selectedId && ids.includes(selectedId) ? selectedId : (ids[0] ?? null);
  const currentDept = departments.items.find(d => d.id === current) ?? null;
  const rows = current ? view.positionsOf(current) : [];
  const usageOf = (kind: CatalogKind, name: string) =>
    (kind === 'departments' ? departmentUsage : positionUsage)?.get(name) ?? 0;

  const select = (id: string) => {
    setSelectedId(id);
    setRenamingId(null);
    setShowDetail(true);
  };

  const addDepartment = (name: string) =>
    run('Não foi possível acrescentar o departamento', async () => {
      const created = await departments.create.mutateAsync(name);
      setQuery('');
      select(created.id);
    });

  const renameItem = (kind: CatalogKind, id: string, name: string) =>
    run('Não foi possível mudar o nome', async () => {
      await (kind === 'departments' ? departments : positionsCatalog).rename.mutateAsync({
        id,
        name,
      });
      toast({
        title: 'Nome atualizado',
        description: 'As fichas com o nome antigo também mudaram.',
      });
    });

  const movePosition = async (departmentId: string) => {
    if (!moving) return;
    const ok = await run('Não foi possível mudar de departamento', () =>
      positions.move.mutateAsync({ id: moving.id, departmentId })
    );
    if (!ok) return;
    const target = departments.items.find(d => d.id === departmentId)?.name ?? '';
    toast({ title: 'Função mudada de departamento', description: `${moving.name} → ${target}` });
    setMoving(null);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const catalog = deleting.kind === 'departments' ? departments : positionsCatalog;
    await run('Não foi possível apagar', () => catalog.remove.mutateAsync(deleting.item.id));
    setDeleting(null);
  };

  const isLoading = departments.isLoading || positions.isLoading;
  const loadError = departments.isError || positions.isError;
  const deletingUsage = deleting ? usageOf(deleting.kind, deleting.item.name) : 0;

  return (
    <section className="rounded-[24px] bg-white p-5 shadow-rz-soft ring-1 ring-rz-line">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rz-primary-soft text-rz-primary">
          <Network className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[16px] font-extrabold">Departamentos e funções</h3>
          <p className="text-[12.5px] text-rz-muted">
            {departments.items.length} departamentos · {positions.items.length} funções. Cada função
            pertence a um só departamento.
          </p>
        </div>
        <label className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rz-muted" />
          <Input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Procurar função ou departamento"
            aria-label="Procurar função ou departamento"
            className="h-9 pl-9 text-[13px]"
          />
        </label>
      </header>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map(key => (
            <div key={key} className="h-12 animate-pulse rounded-2xl bg-rz-canvas" />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-[240px_minmax(0,1fr)]">
          <div
            className={cn('md:border-r md:border-rz-line md:pr-4', showDetail && 'max-md:hidden')}
          >
            <DepartmentList
              departments={view.departments}
              countOf={id => view.positionsOf(id).length}
              unassignedCount={view.unassigned.length}
              selectedId={current}
              onSelect={select}
              isSearching={!!query.trim()}
              addPending={departments.create.isPending}
              onAdd={addDepartment}
            />
          </div>
          <div className={cn(!showDetail && 'max-md:hidden')}>
            {loadError ? (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700">
                <span className="flex-1">
                  {departments.isError
                    ? 'Não foi possível carregar os departamentos.'
                    : 'Não foi possível carregar as funções.'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (departments.isError) void departments.refetch();
                    if (positions.isError) void positions.refetch();
                  }}
                  className="font-semibold underline"
                >
                  Tentar outra vez
                </button>
              </div>
            ) : !current ? (
              <p className="rounded-2xl bg-rz-canvas px-3 py-6 text-center text-[13px] text-rz-muted">
                {query.trim()
                  ? 'Nada encontrado.'
                  : 'Ainda não há departamentos. Acrescente o primeiro à esquerda.'}
              </p>
            ) : (
              <DepartmentDetail
                key={current}
                department={currentDept}
                positionCount={rows.length}
                peopleCount={currentDept ? usageOf('departments', currentDept.name) : 0}
                renamePending={departments.rename.isPending}
                onRename={name => renameItem('departments', currentDept!.id, name)}
                onDelete={() =>
                  currentDept && setDeleting({ kind: 'departments', item: currentDept })
                }
                addPending={positions.create.isPending}
                onAddPosition={name =>
                  run('Não foi possível acrescentar a função', () =>
                    positions.create.mutateAsync({ name, departmentId: currentDept!.id })
                  )
                }
                onBack={() => setShowDetail(false)}
                emptyText={
                  query.trim()
                    ? 'Nenhuma função com esse nome.'
                    : 'Ainda sem funções neste departamento.'
                }
              >
                {rows.map(position => {
                  const summary = adminSummary.data?.get(position.id);
                  const isAdmin = !!summary?.adminEnabled && (summary?.permissionCount ?? 0) > 0;
                  return (
                    <PositionRow
                      key={position.id}
                      position={position}
                      usage={usageOf('job_positions', position.name)}
                      admin={isAdmin ? { memberCount: summary?.memberCount ?? 0 } : null}
                      isRenaming={renamingId === position.id}
                      onStartRename={() => setRenamingId(position.id)}
                      onRename={async name => {
                        if (await renameItem('job_positions', position.id, name))
                          setRenamingId(null);
                      }}
                      onCancelRename={() => setRenamingId(null)}
                      renamePending={positionsCatalog.rename.isPending}
                      onPermissions={() => setPermissionsOf(position)}
                      onMove={() => setMoving(position)}
                      moveLabel={currentDept ? 'Mudar de departamento' : 'Escolher departamento'}
                      onDelete={() => setDeleting({ kind: 'job_positions', item: position })}
                    />
                  );
                })}
              </DepartmentDetail>
            )}
          </div>
        </div>
      )}

      <DeleteConfirmDialog
        open={!!deleting}
        onOpenChange={value => !value && setDeleting(null)}
        title={deleting?.kind === 'departments' ? 'Apagar departamento' : 'Apagar função'}
        description={
          deletingUsage > 0
            ? `${deletingUsage} colaborador(es) têm este nome na ficha: mantêm-no até escolher outro.`
            : 'Deixa de aparecer para escolher nas fichas.'
        }
        itemName={deleting?.item.name}
        onConfirm={confirmDelete}
        isLoading={departments.remove.isPending || positionsCatalog.remove.isPending}
      />
      <MovePositionDialog
        position={moving}
        departments={departments.items}
        isPending={positions.move.isPending}
        onClose={() => setMoving(null)}
        onConfirm={movePosition}
      />
      <FunctionPermissionsDialog
        position={permissionsOf}
        onClose={() => setPermissionsOf(null)}
        onSaved={() => void adminSummary.refetch()}
      />
    </section>
  );
};
