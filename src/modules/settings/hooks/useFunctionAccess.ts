import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ADMIN_PERMISSIONS_KEY } from '@/hooks/useAdminPermissions';
import { functionAccessService } from '../services/functionAccessService';
import type { AdminScope, FunctionAccess } from '../lib/functionAccess';

const ACCESS_KEY = ['admin', 'function-access'] as const;
const SCOPES_KEY = ['admin', 'function-scopes'] as const;
const SUMMARY_KEY = ['admin', 'position-admin-summary'] as const;

/** Listas para escolher (departamentos de suporte, empresas e grupos). */
export const useAccessOptions = (enabled: boolean) =>
  useQuery({
    queryKey: ['admin', 'function-access-options'],
    queryFn: functionAccessService.options,
    enabled,
  });

/**
 * Permissões gravadas de uma função. O que está em memória aparece logo, mas só se pode mudar
 * (`isFresh`) depois de o confirmar na base de dados: guardar sobre uma cópia antiga desfazia o
 * que outro Super Admin tivesse retirado entretanto.
 */
export const useFunctionAccess = (positionId: string | null) => {
  const [openedAt] = useState(() => Date.now());
  const query = useQuery({
    queryKey: [...ACCESS_KEY, positionId],
    queryFn: () => functionAccessService.load(positionId as string),
    enabled: !!positionId,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  return { ...query, isFresh: query.dataUpdatedAt >= openedAt };
};

/** positionId → alcance, das funções que entram no admin. */
export const usePositionScopes = (enabled: boolean) => {
  const query = useQuery({
    queryKey: SCOPES_KEY,
    queryFn: functionAccessService.scopes,
    enabled,
  });
  const scopes = useMemo(
    () => new Map<string, AdminScope>((query.data ?? []).map(s => [s.positionId, s.scope])),
    [query.data]
  );
  return { ...query, scopes };
};

export const useSaveFunctionAccess = (positionId: string | null) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, access }: { groupId: string; access: FunctionAccess }) =>
      functionAccessService.save(groupId, access),
    // Também em caso de erro: a gravação tem vários passos e pode ter ficado a meio.
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: [...ACCESS_KEY, positionId] }),
        client.invalidateQueries({ queryKey: SCOPES_KEY }),
        client.invalidateQueries({ queryKey: SUMMARY_KEY }),
        client.invalidateQueries({ queryKey: ADMIN_PERMISSIONS_KEY }),
      ]),
  });
};
