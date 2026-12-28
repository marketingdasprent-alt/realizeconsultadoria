import { vi } from 'vitest';

type Row = Record<string, unknown>;
type Failure = { code?: string; message: string };

/**
 * Base de dados em memória para testes de página: tabelas e funções (rpc) à escolha de cada teste.
 * `calls` guarda as escritas por ordem; `fail['delete departments']` faz essa operação falhar.
 */
export const memory = {
  tables: {} as Record<string, Row[]>,
  rpc: {} as Record<string, (args: Row) => unknown>,
  fail: {} as Record<string, Failure | undefined>,
  calls: [] as string[],
  seq: 0,
  reset() {
    memory.tables = {};
    memory.rpc = {};
    memory.fail = {};
    memory.calls = [];
    memory.seq = 0;
  },
};

type Operation = 'select' | 'insert' | 'update' | 'delete';

const from = (table: string) => {
  const filters: ((row: Row) => boolean)[] = [];
  let operation: Operation = 'select';
  let values: Row[] = [];
  let isSingle = false;

  const run = () => {
    const error = memory.fail[`${operation} ${table}`] ?? null;
    if (operation !== 'select') {
      const size = operation === 'insert' ? ` ${values.length}` : '';
      memory.calls.push(`${operation} ${table}${size}`);
    }
    if (error) return { data: null, error };
    const rows = memory.tables[table] ?? [];
    let found = rows.filter(row => filters.every(filter => filter(row)));
    if (operation === 'insert') {
      found = values.map(row => ({ id: `${table}-${++memory.seq}`, ...row }));
      memory.tables[table] = [...rows, ...found];
    }
    if (operation === 'update') found.forEach(row => Object.assign(row, values[0]));
    if (operation === 'delete') memory.tables[table] = rows.filter(row => !found.includes(row));
    // Cópias: quem lê não pode ficar com as linhas da base na mão.
    const copies = found.map(row => ({ ...row }));
    return { data: isSingle ? (copies[0] ?? null) : copies, error: null };
  };

  const builder: Record<string, unknown> = {};
  const chain = (effect?: (...args: never[]) => void) =>
    vi.fn((...args: never[]) => {
      effect?.(...args);
      return builder;
    });
  const write = (next: Operation) =>
    chain((input?: Row | Row[]) => {
      operation = next;
      values = input ? [input].flat() : [];
    });
  Object.assign(builder, {
    select: chain(),
    order: chain(),
    limit: chain(),
    range: chain(),
    insert: write('insert'),
    update: write('update'),
    delete: write('delete'),
    eq: chain((column: string, value: unknown) => {
      filters.push(row => row[column] === value);
    }),
    in: chain((column: string, list: unknown[]) => {
      filters.push(row => list.includes(row[column]));
    }),
    not: chain((column: string) => {
      filters.push(row => row[column] !== null && row[column] !== undefined);
    }),
    single: chain(() => {
      isSingle = true;
    }),
    maybeSingle: chain(() => {
      isSingle = true;
    }),
    then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
      Promise.resolve().then(run).then(resolve, reject),
  });
  return builder;
};

export const supabase = {
  from,
  rpc: async (name: string, args: Row = {}) => {
    const error = memory.fail[`rpc ${name}`] ?? null;
    return { data: error ? null : (memory.rpc[name]?.(args) ?? null), error };
  },
};
