import { TINTS } from '@/lib/tints';

/** As cores com contraste de pelo menos 4,5:1 com texto branco pequeno. */
const PALETTE = [
  TINTS.blue,
  TINTS.pink,
  TINTS.brown,
  TINTS.purple,
  TINTS.red,
  TINTS.indigo,
] as const;

const startOf = (id: string) => [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);

/**
 * Uma cor por sistema. Depende do id e não da ordem nem do nome: mudar a ordem ou o nome nas
 * Definições não troca as cores. Só se repetem quando há mais sistemas do que cores;
 * juntar ou apagar um sistema pode mudar a cor de outro.
 */
export const systemTints = (ids: readonly string[]): Map<string, string> => {
  const tints = new Map<string, string>();
  let free = new Set<number>();
  for (const id of [...ids].sort()) {
    if (free.size === 0) free = new Set(PALETTE.keys());
    let at = startOf(id) % PALETTE.length;
    while (!free.has(at)) at = (at + 1) % PALETTE.length;
    free.delete(at);
    tints.set(id, PALETTE[at]);
  }
  return tints;
};
