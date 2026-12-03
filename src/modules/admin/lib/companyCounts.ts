import { NO_COMPANY } from './credentials';

/** Conta os itens por empresa (para a coluna): 'all', cada id e NO_COMPANY. */
export const countByCompany = <T>(
  items: readonly T[],
  companyOf: (item: T) => string | null | undefined
): Map<string, number> => {
  const counts = new Map<string, number>([['all', items.length]]);
  for (const item of items) {
    const key = companyOf(item) || NO_COMPANY;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};
