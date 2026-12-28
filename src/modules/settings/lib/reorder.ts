/**
 * Sobe ou desce uma linha e devolve só as posições que mudam. Reaproveita as posições que o
 * conjunto já ocupava; se houver repetidas, passam a seguidas para a troca ter efeito.
 */
export const reorder = (
  items: { id: string; sort_order: number | null }[],
  index: number,
  direction: -1 | 1
): { id: string; sort_order: number }[] => {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [];
  const slots: number[] = [];
  for (const item of items) {
    slots.push(Math.max(item.sort_order ?? 0, (slots[slots.length - 1] ?? -1) + 1));
  }
  const order = [...items];
  [order[index], order[target]] = [order[target], order[index]];
  return order
    .map((item, position) => ({
      id: item.id,
      before: item.sort_order,
      sort_order: slots[position],
    }))
    .filter(row => row.before !== row.sort_order)
    .map(({ id, sort_order }) => ({ id, sort_order }));
};
