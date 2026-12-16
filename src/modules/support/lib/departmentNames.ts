import { fold } from '@/lib/text';

const CONNECTORS = new Set(['e', 'de', 'da', 'do', 'das', 'dos']);

const nameKey = (name: string): string =>
  fold(name)
    .split(/[^a-z0-9]+/)
    .filter(word => word && !CONNECTORS.has(word))
    .sort()
    .join(' ');

/** O mesmo departamento escrito de outra forma: "Marketing | TI" = "Marketing e TI". */
export const isSameDepartment = (a: string, b: string): boolean => {
  const key = nameKey(a);
  return key !== '' && key === nameKey(b);
};
