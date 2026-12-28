import { useToast } from '@/hooks/use-toast';
import {
  useCatalog,
  useCatalogUsage,
  usePositionAdminSummary,
  usePositions,
} from '@/modules/admin/hooks/useCatalog';
import type { CatalogKind } from '@/modules/admin/services/catalogService';
import { errorText } from '../lib/errors';

/** Departamentos e funções juntos, com as ações das páginas «Funções» e «Departamentos». */
export const useTeamCatalog = () => {
  const { toast } = useToast();
  const departments = useCatalog('departments');
  const positionCatalog = useCatalog('job_positions');
  const positions = usePositions();
  const { data: departmentUsage } = useCatalogUsage('departments');
  const { data: positionUsage } = useCatalogUsage('job_positions');
  const summary = usePositionAdminSummary();

  /** Corre uma ação e diz se correu bem; a falha aparece sempre a quem a pediu. */
  const run = async (failTitle: string, action: () => Promise<unknown>): Promise<boolean> => {
    try {
      await action();
      return true;
    } catch (error: unknown) {
      toast({ title: failTitle, description: errorText(error), variant: 'destructive' });
      return false;
    }
  };

  const catalogOf = (kind: CatalogKind) => (kind === 'departments' ? departments : positionCatalog);

  const rename = (kind: CatalogKind, id: string, name: string) =>
    run('Não foi possível mudar o nome', async () => {
      await catalogOf(kind).rename.mutateAsync({ id, name });
      toast({
        title: 'Nome atualizado',
        description: 'As fichas com o nome antigo também mudaram.',
      });
    });

  const remove = (kind: CatalogKind, id: string) =>
    run('Não foi possível apagar', () => catalogOf(kind).remove.mutateAsync(id));

  const isAdminPosition = (id: string) => {
    const entry = summary.data?.get(id);
    return !!entry?.adminEnabled && entry.permissionCount > 0;
  };

  return {
    departments: departments.items,
    positions: positions.items,
    isLoading: departments.isLoading || positions.isLoading,
    isError: departments.isError || positions.isError,
    isSummaryLoading: summary.isLoading,
    isSummaryError: summary.isError && !summary.data,
    isSummaryReady: !!summary.data,
    refetch: () => {
      void departments.refetch();
      void positions.refetch();
      if (summary.isError) void summary.refetch();
    },
    isSaving:
      departments.create.isPending ||
      departments.rename.isPending ||
      departments.remove.isPending ||
      positionCatalog.rename.isPending ||
      positionCatalog.remove.isPending ||
      positions.create.isPending ||
      positions.move.isPending,
    /** Quantas fichas têm este nome; null enquanto a contagem não chegou (ou falhou). */
    usageOf: (kind: CatalogKind, name: string): number | null => {
      const usage = kind === 'departments' ? departmentUsage : positionUsage;
      return usage ? (usage.get(name) ?? 0) : null;
    },
    isAdminPosition,
    createDepartment: (name: string) =>
      run('Não foi possível acrescentar o departamento', () =>
        departments.create.mutateAsync(name)
      ),
    /** Devolve a função criada (para a abrir logo), ou null se falhou. */
    createPosition: async (name: string, departmentId: string): Promise<string | null> => {
      let id: string | null = null;
      await run('Não foi possível acrescentar a função', async () => {
        id = (await positions.create.mutateAsync({ name, departmentId })).id;
      });
      return id;
    },
    movePosition: (id: string, departmentId: string) =>
      run('Não foi possível mudar de departamento', () =>
        positions.move.mutateAsync({ id, departmentId })
      ),
    rename,
    remove,
  };
};

export type TeamCatalog = ReturnType<typeof useTeamCatalog>;
