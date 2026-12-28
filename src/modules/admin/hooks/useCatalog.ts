import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  catalogService,
  positionAdminService,
  positionService,
  type CatalogItem,
  type CatalogKind,
  type PositionItem,
} from '../services/catalogService';
import { ADMIN_PEOPLE_KEY } from './useAdminPeople';

const POSITIONS_KEY = ['admin', 'positions'];
const CATALOG_STALE_MS = 60_000;

const unwrap = async <T>(promise: Promise<{ data: T; error: unknown }>): Promise<T> => {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
};

const mustSucceed = async (promise: Promise<{ error: unknown }>) => {
  const { error } = await promise;
  if (error) throw error;
};

/** Uma lista gerida (departamentos ou funções) com criar, mudar o nome e apagar. */
export const useCatalog = (kind: CatalogKind) => {
  const queryClient = useQueryClient();
  const key = ['admin', 'catalog', kind];

  const items = useQuery({
    queryKey: key,
    queryFn: () => unwrap(catalogService.list(kind)),
    // Mostra logo o que já tem e as mutações abaixo refrescam: mudar de página não espera pela rede.
    staleTime: CATALOG_STALE_MS,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: key });
    queryClient.invalidateQueries({ queryKey: ['admin', 'catalog-usage', kind] });
    queryClient.invalidateQueries({ queryKey: POSITIONS_KEY });
    // O nome também muda nas fichas, e apagar uma função apaga o acesso que ela dava.
    queryClient.invalidateQueries({ queryKey: ADMIN_PEOPLE_KEY });
    queryClient.invalidateQueries({ queryKey: ['admin', 'catalog-people'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'position-admin-summary'] });
    queryClient.invalidateQueries({ queryKey: ['org-department-leads'] });
  };

  const create = useMutation({
    mutationFn: async (name: string): Promise<CatalogItem> => {
      const { data, error } = await catalogService.create(kind, name);
      if (error || !data) throw error ?? new Error('Não foi possível criar.');
      return data;
    },
    onSuccess: refresh,
  });
  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      mustSucceed(catalogService.rename(kind, id, name)),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => mustSucceed(catalogService.remove(kind, id)),
    onSuccess: refresh,
  });

  return {
    items: items.data ?? [],
    isLoading: items.isLoading,
    isError: items.isError,
    refetch: items.refetch,
    create,
    rename,
    remove,
  };
};

/** Quantos colaboradores usam cada nome (para a gestão das listas). */
export const useCatalogUsage = (kind: CatalogKind) =>
  useQuery({
    queryKey: ['admin', 'catalog-usage', kind],
    queryFn: () => unwrap(catalogService.usage(kind)),
    staleTime: CATALOG_STALE_MS,
  });

/** Funções com o departamento de cada uma: criar dentro de um departamento e mudar de departamento. */
export const usePositions = () => {
  const queryClient = useQueryClient();
  const positions = useQuery({
    queryKey: POSITIONS_KEY,
    queryFn: () => unwrap(positionService.list()),
    staleTime: CATALOG_STALE_MS,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: POSITIONS_KEY });
    queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'job_positions'] });
  };

  const create = useMutation({
    mutationFn: async ({ name, departmentId }: { name: string; departmentId: string }) => {
      const { data, error } = await positionService.create(name, departmentId);
      if (error || !data) throw error ?? new Error('Não foi possível criar.');
      return data as PositionItem;
    },
    onSuccess: refresh,
  });
  const move = useMutation({
    mutationFn: ({ id, departmentId }: { id: string; departmentId: string }) =>
      mustSucceed(positionService.move(id, departmentId)),
    onSuccess: refresh,
  });

  return {
    items: positions.data ?? [],
    isLoading: positions.isLoading,
    isError: positions.isError,
    refetch: positions.refetch,
    create,
    move,
  };
};

/** Funções que dão acesso ao admin (permissões e pessoas), para as Definições. */
export const usePositionAdminSummary = () =>
  useQuery({
    queryKey: ['admin', 'position-admin-summary'],
    queryFn: () => unwrap(positionAdminService.summary()),
    staleTime: CATALOG_STALE_MS,
  });
