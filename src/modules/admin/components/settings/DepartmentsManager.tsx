import { useState, type ReactNode } from 'react';
import {
  ArrowRightLeft,
  Briefcase,
  KeyRound,
  ShieldCheck,
  Check,
  ChevronDown,
  Loader2,
  Network,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import DeleteConfirmDialog from '@/components/admin/DeleteConfirmDialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  useCatalog,
  useCatalogUsage,
  usePositionAdminSummary,
  usePositions,
} from '../../hooks/useCatalog';
import { CatalogPeoplePopover } from './CatalogPeoplePopover';
import { FunctionPermissionsDialog } from './FunctionPermissionsDialog';
import { MovePositionDialog } from './MovePositionDialog';
import type { CatalogItem, CatalogKind } from '../../services/catalogService';

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Erro inesperado.');

const people = (count: number) => `${count} ${count === 1 ? 'pessoa' : 'pessoas'}`;

const ICON_BUTTON =
  'rounded-full p-2 text-rz-muted opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100 max-md:opacity-100';

/** Linha de um departamento ou função: nome, quantas pessoas, mudar o nome e apagar. */
const ItemRow = ({
  item,
  kind,
  usage,
  onDelete,
  onMove,
  leading,
  extra,
}: {
  item: CatalogItem;
  kind: CatalogKind;
  usage: number;
  onDelete: () => void;
  /** Só nas funções: abre a janela para mudar de departamento. */
  onMove?: () => void;
  leading?: ReactNode;
  extra?: ReactNode;
}) => {
  const { toast } = useToast();
  const { rename } = useCatalog(kind);
  const [editing, setEditing] = useState<string | null>(null);
  const noun = kind === 'departments' ? 'o departamento' : 'a função';

  const save = async () => {
    if (!editing?.trim()) return;
    try {
      await rename.mutateAsync({ id: item.id, name: editing });
      setEditing(null);
      toast({
        title: 'Nome atualizado',
        description: 'As fichas com o nome antigo também mudaram.',
      });
    } catch (error: unknown) {
      toast({
        title: 'Não foi possível mudar o nome',
        description: errorText(error),
        variant: 'destructive',
      });
    }
  };

  if (editing !== null) {
    return (
      <div className="flex items-center gap-2 py-1.5">
        <Input
          autoFocus
          aria-label={`Novo nome para ${noun} ${item.name}`}
          value={editing}
          onChange={event => setEditing(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') void save();
            if (event.key === 'Escape') setEditing(null);
          }}
          className="h-9"
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={rename.isPending}
          className="rounded-full p-2 text-emerald-600 hover:bg-emerald-50"
          aria-label="Guardar"
        >
          {rename.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setEditing(null)}
          className="rounded-full p-2 text-rz-muted hover:bg-rz-canvas"
          aria-label="Cancelar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="group flex flex-wrap items-center gap-2 py-1.5">
      {leading ?? (
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{item.name}</span>
      )}
      {usage > 0 && <CatalogPeoplePopover kind={kind} name={item.name} count={usage} />}
      {extra}
      <button
        type="button"
        onClick={() => setEditing(item.name)}
        className={cn(ICON_BUTTON, 'hover:bg-rz-canvas hover:text-rz-ink')}
        aria-label={`Mudar o nome de ${item.name}`}
      >
        <Pencil className="h-4 w-4" />
      </button>
      {onMove && (
        <button
          type="button"
          onClick={onMove}
          className={cn(ICON_BUTTON, 'hover:bg-rz-canvas hover:text-rz-ink')}
          aria-label={`Mudar ${item.name} de departamento`}
          title="Mudar de departamento"
        >
          <ArrowRightLeft className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        onClick={onDelete}
        className={cn(ICON_BUTTON, 'hover:bg-red-50 hover:text-red-600')}
        aria-label={`Apagar ${item.name}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
};

/** Formulário curto "nome + Acrescentar". */
const AddForm = ({
  placeholder,
  label,
  isPending,
  onAdd,
}: {
  placeholder: string;
  label: string;
  isPending: boolean;
  onAdd: (name: string) => Promise<boolean>;
}) => {
  const [name, setName] = useState('');
  return (
    <form
      className="flex gap-2"
      onSubmit={async event => {
        event.preventDefault();
        if (name.trim() && (await onAdd(name))) setName('');
      }}
    >
      <Input
        value={name}
        onChange={event => setName(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
      <button
        type="submit"
        disabled={!name.trim() || isPending}
        className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-rz-primary px-4 text-[13.5px] font-bold text-white disabled:opacity-50"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        Acrescentar
      </button>
    </form>
  );
};

/**
 * Configurações → Equipa: os departamentos e, dentro de cada um, as suas funções
 * (docs/departamentos-funcoes.md). As funções antigas ainda sem departamento ficam em
 * «Sem departamento» até serem arrumadas.
 */
export const DepartmentsManager = () => {
  const { toast } = useToast();
  const departments = useCatalog('departments');
  const positionsCatalog = useCatalog('job_positions');
  const positions = usePositions();
  const { data: departmentUsage } = useCatalogUsage('departments');
  const { data: positionUsage } = useCatalogUsage('job_positions');
  const adminSummary = usePositionAdminSummary();
  const [permissionsOf, setPermissionsOf] = useState<CatalogItem | null>(null);
  const [moving, setMoving] = useState<(CatalogItem & { departmentId: string | null }) | null>(
    null
  );
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [deleting, setDeleting] = useState<{ kind: CatalogKind; item: CatalogItem } | null>(null);

  const toggle = (id: string) =>
    setOpen(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const fail = (title: string, error: unknown) =>
    toast({ title, description: errorText(error), variant: 'destructive' });

  const addDepartment = async (name: string) => {
    try {
      const created = await departments.create.mutateAsync(name);
      setOpen(current => new Set(current).add(created.id));
      return true;
    } catch (error: unknown) {
      fail('Não foi possível acrescentar o departamento', error);
      return false;
    }
  };

  const addPosition = async (departmentId: string, name: string) => {
    try {
      await positions.create.mutateAsync({ name, departmentId });
      return true;
    } catch (error: unknown) {
      fail('Não foi possível acrescentar a função', error);
      return false;
    }
  };

  const movePosition = async (item: CatalogItem, departmentId: string) => {
    try {
      await positions.move.mutateAsync({ id: item.id, departmentId });
      const target = departments.items.find(d => d.id === departmentId)?.name ?? '';
      toast({ title: 'Função mudada de departamento', description: `${item.name} → ${target}` });
      setMoving(null);
    } catch (error: unknown) {
      fail('Não foi possível mudar de departamento', error);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const catalog = deleting.kind === 'departments' ? departments : positionsCatalog;
    try {
      await catalog.remove.mutateAsync(deleting.item.id);
      setDeleting(null);
    } catch (error: unknown) {
      setDeleting(null);
      fail('Não foi possível apagar', error);
    }
  };

  const usageOf = (kind: CatalogKind, name: string) =>
    (kind === 'departments' ? departmentUsage : positionUsage)?.get(name) ?? 0;

  /** «Admin · N pessoas» quando a função tem permissões, e o botão Permissões. */
  const permissionsControls = (item: CatalogItem) => {
    const summary = adminSummary.data?.get(item.id);
    const isAdmin = !!summary?.adminEnabled && (summary?.permissionCount ?? 0) > 0;
    return (
      <>
        {isAdmin && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3 w-3" aria-hidden />
            Admin · {people(summary?.memberCount ?? 0)}
          </span>
        )}
        <button
          type="button"
          onClick={() => setPermissionsOf(item)}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-rz-primary ring-1 ring-rz-line hover:bg-rz-primary-soft"
          aria-label={`Permissões de ${item.name}`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden />
          Permissões
        </button>
      </>
    );
  };

  /** Só para as funções «Sem departamento»: escolher o primeiro departamento. */
  const moveSelect = (item: CatalogItem, currentId: string | null) => (
    <Select value={currentId ?? ''} onValueChange={value => void movePosition(item, value)}>
      <SelectTrigger
        aria-label={`Departamento de ${item.name}`}
        className="h-8 w-auto min-w-[150px] max-w-[220px] rounded-full border-rz-line text-[12.5px]"
      >
        <SelectValue placeholder="Escolher departamento" />
      </SelectTrigger>
      <SelectContent>
        {departments.items.map(department => (
          <SelectItem key={department.id} value={department.id}>
            {department.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const isLoading = departments.isLoading || positions.isLoading;
  const loadError = departments.isError || positions.isError;
  const unassigned = positions.items.filter(
    position =>
      !position.departmentId || !departments.items.some(d => d.id === position.departmentId)
  );
  const deletingUsage = deleting ? usageOf(deleting.kind, deleting.item.name) : 0;

  return (
    <section className="rounded-[24px] bg-white p-5 shadow-rz-soft ring-1 ring-rz-line">
      <header className="mb-1 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rz-primary-soft text-rz-primary">
          <Network className="h-[18px] w-[18px]" />
        </span>
        <h3 className="flex-1 text-[16px] font-extrabold">Departamentos e funções</h3>
        <span className="text-[12.5px] font-semibold text-rz-muted">
          {departments.items.length} departamentos · {positions.items.length} funções
        </span>
      </header>
      <p className="mb-4 text-[12.5px] text-rz-muted">
        Crie o departamento e, dentro dele, as funções. Cada função pertence a um só departamento.
      </p>

      <AddForm
        placeholder="Novo departamento (ex.: Oficina)"
        label="Nome do novo departamento"
        isPending={departments.create.isPending}
        onAdd={addDepartment}
      />

      {isLoading ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2].map(key => (
            <div key={key} className="h-12 animate-pulse rounded-2xl bg-rz-canvas" />
          ))}
        </div>
      ) : loadError ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700">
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
      ) : departments.items.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-rz-canvas px-3 py-4 text-center text-[13px] text-rz-muted">
          Ainda não há departamentos. Acrescente o primeiro acima.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {departments.items.map(department => {
            const own = positions.items.filter(p => p.departmentId === department.id);
            const isOpen = open.has(department.id);
            const panelId = `dept-${department.id}`;
            return (
              <li key={department.id} className="rounded-2xl ring-1 ring-rz-line">
                <div className="px-3">
                  <ItemRow
                    item={department}
                    kind="departments"
                    usage={usageOf('departments', department.name)}
                    onDelete={() => setDeleting({ kind: 'departments', item: department })}
                    leading={
                      <button
                        type="button"
                        onClick={() => toggle(department.id)}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-xl py-1 text-left"
                      >
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 shrink-0 text-rz-muted transition-transform',
                            !isOpen && '-rotate-90'
                          )}
                          aria-hidden
                        />
                        <span className="truncate text-[14.5px] font-bold">{department.name}</span>
                        <span className="shrink-0 text-[12px] font-medium text-rz-muted">
                          {own.length} {own.length === 1 ? 'função' : 'funções'}
                        </span>
                      </button>
                    }
                  />
                </div>
                {isOpen && (
                  <div id={panelId} className="space-y-2 border-t border-rz-line px-3 pb-3 pt-2">
                    {own.length === 0 ? (
                      <p className="px-1 py-1 text-[12.5px] text-rz-muted">
                        Ainda sem funções neste departamento.
                      </p>
                    ) : (
                      <ul className="divide-y divide-rz-line pl-6">
                        {own.map(position => (
                          <li key={position.id}>
                            <ItemRow
                              item={position}
                              kind="job_positions"
                              usage={usageOf('job_positions', position.name)}
                              onDelete={() =>
                                setDeleting({ kind: 'job_positions', item: position })
                              }
                              onMove={() => setMoving(position)}
                              leading={
                                <span className="flex min-w-0 flex-1 items-center gap-2">
                                  <Briefcase
                                    className="h-3.5 w-3.5 shrink-0 text-rz-muted"
                                    aria-hidden
                                  />
                                  <span className="truncate text-[13.5px] font-medium">
                                    {position.name}
                                  </span>
                                </span>
                              }
                              extra={permissionsControls(position)}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="pl-6">
                      <AddForm
                        placeholder={`Nova função em ${department.name}`}
                        label={`Nome da nova função em ${department.name}`}
                        isPending={positions.create.isPending}
                        onAdd={name => addPosition(department.id, name)}
                      />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!isLoading && !loadError && unassigned.length > 0 && (
        <div className="mt-5 rounded-2xl bg-amber-50 px-3 py-3 ring-1 ring-amber-200">
          <h4 className="text-[14px] font-bold text-amber-900">
            Sem departamento ({unassigned.length})
          </h4>
          <p className="mb-2 text-[12.5px] text-amber-800">
            Funções antigas ainda por arrumar. Escolha o departamento de cada uma.
          </p>
          <ul className="divide-y divide-amber-200">
            {unassigned.map(position => (
              <li key={position.id}>
                <ItemRow
                  item={position}
                  kind="job_positions"
                  usage={usageOf('job_positions', position.name)}
                  onDelete={() => setDeleting({ kind: 'job_positions', item: position })}
                  extra={
                    <>
                      {permissionsControls(position)}
                      {moveSelect(position, null)}
                    </>
                  }
                />
              </li>
            ))}
          </ul>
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
        onConfirm={departmentId =>
          moving ? movePosition(moving, departmentId) : Promise.resolve()
        }
      />

      <FunctionPermissionsDialog
        position={permissionsOf}
        onClose={() => setPermissionsOf(null)}
        onSaved={() => void adminSummary.refetch()}
      />
    </section>
  );
};
