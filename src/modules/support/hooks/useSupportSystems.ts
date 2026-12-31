import { useCallback, useContext, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/hooks/use-toast';
import { TINTS } from '@/lib/tints';
import { WorkspaceContext } from '@/modules/workspace/context/workspaceContext';
import { DEMO_SYSTEMS } from '../lib/demoData';
import { systemTints } from '../lib/systemTints';
import { supportSystemsService, type SupportSystem } from '../services/supportSystemsService';

export const SYSTEMS_KEY = ['support', 'systems'] as const;

/**
 * Os sistemas de suporte (todos, também os desativados), o nome de cada um e os de uma equipa.
 * Serve o formulário de novo pedido, a fila de quem trata e as Definições.
 */
export const useSupportSystems = (enabled = true) => {
  // Também se usa no painel de administração, fora do Workspace.
  const isPreview = useContext(WorkspaceContext)?.isPreview ?? false;
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: SYSTEMS_KEY,
    queryFn: supportSystemsService.list,
    enabled: enabled && !isPreview,
    staleTime: 5 * 60_000,
  });
  const systems = useMemo<SupportSystem[]>(
    () => (isPreview ? DEMO_SYSTEMS : (data ?? [])),
    [isPreview, data]
  );
  const names = useMemo(() => new Map(systems.map(s => [s.id, s.name])), [systems]);
  const nameOf = useCallback(
    (id: string | null | undefined) => (id ? (names.get(id) ?? null) : null),
    [names]
  );
  const tints = useMemo(() => systemTints(systems.map(s => s.id)), [systems]);
  const tintOf = useCallback(
    (id: string | null | undefined) => (id && tints.get(id)) || TINTS.slate,
    [tints]
  );
  /** Os ativos de uma equipa, pela ordem da lista (os do formulário de novo pedido). */
  const activeOf = useCallback(
    (departmentId: string) => systems.filter(s => s.is_active && s.department_id === departmentId),
    [systems]
  );
  const refetch = useCallback(() => qc.invalidateQueries({ queryKey: SYSTEMS_KEY }), [qc]);
  return {
    systems,
    nameOf,
    tintOf,
    activeOf,
    isLoading: !isPreview && isLoading,
    isError,
    refetch,
  };
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Tente outra vez dentro de momentos.';

/** Criar, mudar e apagar sistemas (Definições → Suporte), com aviso de sucesso ou erro. */
export const useSupportSystemActions = () => {
  const qc = useQueryClient();
  const run = useCallback(
    async (action: () => Promise<void>, done: string, failed: string): Promise<boolean> => {
      try {
        await action();
        toast({ title: done });
        return true;
      } catch (error: unknown) {
        toast({ title: failed, description: errorText(error), variant: 'destructive' });
        return false;
      } finally {
        void qc.invalidateQueries({ queryKey: SYSTEMS_KEY });
      }
    },
    [qc]
  );
  return {
    create: (name: string, departmentId: string, sortOrder: number) =>
      run(
        () => supportSystemsService.create({ name, departmentId, sortOrder }),
        'Sistema adicionado',
        'O sistema não foi adicionado'
      ),
    rename: (system: SupportSystem, name: string) =>
      run(
        () => supportSystemsService.update(system.id, { name: name.trim() }),
        'Sistema atualizado',
        'O sistema não foi atualizado'
      ),
    toggle: (system: SupportSystem) =>
      run(
        () => supportSystemsService.update(system.id, { is_active: !system.is_active }),
        system.is_active ? 'Sistema desativado' : 'Sistema ativado',
        'O sistema não foi atualizado'
      ),
    /** Sobe ou desce um sistema na lista da equipa. */
    move: async (items: SupportSystem[], index: number, direction: -1 | 1) => {
      const target = index + direction;
      if (target < 0 || target >= items.length) return;
      const order = [...items];
      [order[index], order[target]] = [order[target], order[index]];
      try {
        // Renumera a equipa toda (1, 2, 3…): posições antigas repetidas ou com saltos deixam de baralhar.
        await Promise.all(
          order
            .map((system, position) => ({ system, sortOrder: position + 1 }))
            .filter(({ system, sortOrder }) => system.sort_order !== sortOrder)
            .map(({ system, sortOrder }) =>
              supportSystemsService.update(system.id, { sort_order: sortOrder })
            )
        );
      } catch (error: unknown) {
        toast({
          title: 'A ordem não mudou',
          description: errorText(error),
          variant: 'destructive',
        });
      } finally {
        void qc.invalidateQueries({ queryKey: SYSTEMS_KEY });
      }
    },
    remove: (system: SupportSystem) =>
      run(
        () => supportSystemsService.remove(system.id),
        'Sistema apagado',
        'O sistema não foi apagado'
      ),
  };
};
