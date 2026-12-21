// Cofre cifrado no aparelho, só na app Realize Mail para Windows: guarda dados (a cópia dos
// emails) no IndexedDB, cada registo cifrado com AES-GCM. A chave vem da app (aleatória, guardada
// protegida pela conta do Windows) e é derivada por utilizador (HKDF), por isso uma conta não
// decifra o que outra guardou. Fora da app de Windows não há cofre (nada se guarda).

const DB_NAME = 'rz-offline';
const DB_VERSION = 1;
const STORE = 'records';
const SEP = '|';

/** O que fica no disco: só o dono, o espaço, a data e o conteúdo cifrado. */
export interface SealedRecord {
  /** `${dono}|${espaço}|${id}` */
  key: string;
  /** Data do conteúdo (ISO), para apagar o que passou do prazo. */
  date: string;
  iv: Uint8Array;
  data: ArrayBuffer;
}

/** Onde os registos ficam (IndexedDB; nos testes, memória). */
export interface VaultBackend {
  get(key: string): Promise<SealedRecord | undefined>;
  put(record: SealedRecord): Promise<void>;
  /** Chaves que começam por `prefix` ('' = todas). */
  keys(prefix: string): Promise<string[]>;
  /** Chaves com data anterior a `isoCutoff`. */
  keysOlderThan(isoCutoff: string): Promise<string[]>;
  remove(keys: string[]): Promise<void>;
}

export interface DeviceVault {
  read<T>(space: string, id: string): Promise<T | null>;
  /** Guarda; false se não foi possível (sem espaço, por exemplo). */
  write(space: string, id: string, date: string, value: unknown): Promise<boolean>;
  /** Ids já guardados num espaço. */
  ids(space: string): Promise<Set<string>>;
  /** Espaços com alguma coisa guardada, dos que começam por `spacePrefix`. */
  spaces(spacePrefix: string): Promise<Set<string>>;
  /** Apaga os espaços que começam por `spacePrefix`. */
  removeSpaces(spacePrefix: string): Promise<void>;
  /** Apaga deste utilizador tudo o que tem data anterior a `isoCutoff`; devolve quantos. */
  removeOlderThan(isoCutoff: string): Promise<number>;
}

interface DesktopBridge {
  cacheKey?: () => Promise<string | null>;
}

const bridge = (): DesktopBridge | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window as unknown as { realizeDesktop?: DesktopBridge }).realizeDesktop;

/** Há cofre neste aparelho? (só a app de Windows dá a chave) */
export const deviceVaultSupported = (): boolean =>
  typeof bridge()?.cacheKey === 'function' && typeof indexedDB !== 'undefined';

// ---- IndexedDB ----------------------------------------------------------------------------------
const request = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

let dbPromise: Promise<IDBDatabase> | null = null;
const openDb = () => {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore(STORE, { keyPath: 'key' });
      store.createIndex('date', 'date');
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => {
      dbPromise = null;
      reject(open.error);
    };
  });
  return dbPromise;
};

const indexedDbBackend = (): VaultBackend => {
  const tx = async (mode: IDBTransactionMode) =>
    (await openDb()).transaction(STORE, mode).objectStore(STORE);
  return {
    get: async key => request((await tx('readonly')).get(key) as IDBRequest<SealedRecord>),
    put: async record => void (await request((await tx('readwrite')).put(record))),
    keys: async prefix => {
      const store = await tx('readonly');
      const range = prefix ? IDBKeyRange.bound(prefix, `${prefix}￿`) : undefined;
      return (await request(store.getAllKeys(range))) as string[];
    },
    keysOlderThan: async isoCutoff => {
      const store = await tx('readonly');
      return (await request(
        store.index('date').getAllKeys(IDBKeyRange.upperBound(isoCutoff, true))
      )) as string[];
    },
    remove: async keys => {
      if (!keys.length) return;
      const store = await tx('readwrite');
      await Promise.all(keys.map(key => request(store.delete(key))));
    },
  };
};

// ---- Cifra -------------------------------------------------------------------------------------
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const userKey = async (rawKeyB64: string, userId: string) => {
  const raw = Uint8Array.from(atob(rawKeyB64), char => char.charCodeAt(0));
  if (raw.length !== 32) throw new Error('Chave da cópia inválida.');
  const master = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode(userId),
      info: encoder.encode('rz-offline-v1'),
    },
    master,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

/** O cofre de um utilizador sobre um armazenamento e uma chave (exportado para os testes). */
export const createVault = async (
  userId: string,
  rawKeyB64: string,
  backend: VaultBackend
): Promise<DeviceVault> => {
  if (!userId || userId.includes(SEP)) throw new Error('Utilizador inválido.');
  const key = await userKey(rawKeyB64, userId);
  const owner = `${userId}${SEP}`;
  const keyOf = (space: string, id: string) => `${owner}${space}${SEP}${id}`;
  // O próprio endereço do registo entra na cifra: um registo trocado de sítio não abre.
  const additionalData = (recordKey: string) => encoder.encode(recordKey);

  return {
    read: async <T>(space: string, id: string) => {
      const recordKey = keyOf(space, id);
      const record = await backend.get(recordKey).catch(() => undefined);
      if (!record) return null;
      try {
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: record.iv, additionalData: additionalData(recordKey) },
          key,
          record.data
        );
        return JSON.parse(decoder.decode(plain)) as T;
      } catch {
        // Cifrado com outra chave (app reinstalada noutra conta do Windows) ou estragado.
        await backend.remove([recordKey]).catch(() => undefined);
        return null;
      }
    },
    write: async (space, id, date, value) => {
      const recordKey = keyOf(space, id);
      try {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv, additionalData: additionalData(recordKey) },
          key,
          encoder.encode(JSON.stringify(value))
        );
        await backend.put({ key: recordKey, date, iv, data });
        return true;
      } catch {
        return false;
      }
    },
    ids: async space => {
      const prefix = `${owner}${space}${SEP}`;
      const keys = await backend.keys(prefix).catch(() => [] as string[]);
      return new Set(keys.map(k => k.slice(prefix.length)));
    },
    spaces: async spacePrefix => {
      const keys = await backend.keys(`${owner}${spacePrefix}`).catch(() => [] as string[]);
      return new Set(keys.map(k => k.slice(owner.length).split(SEP)[0]));
    },
    removeSpaces: async spacePrefix => {
      const keys = await backend.keys(`${owner}${spacePrefix}`).catch(() => [] as string[]);
      await backend.remove(keys).catch(() => undefined);
    },
    removeOlderThan: async isoCutoff => {
      const keys = (await backend.keysOlderThan(isoCutoff).catch(() => [] as string[])).filter(k =>
        k.startsWith(owner)
      );
      await backend.remove(keys).catch(() => undefined);
      return keys.length;
    },
  };
};

const vaults = new Map<string, Promise<DeviceVault | null>>();

/** O cofre deste utilizador, ou null fora da app de Windows (ou sem chave). */
export const openDeviceVault = (userId: string | null | undefined): Promise<DeviceVault | null> => {
  if (!userId || !deviceVaultSupported()) return Promise.resolve(null);
  let vault = vaults.get(userId);
  if (!vault) {
    vault = (async () => {
      const rawKey = await bridge()!.cacheKey!().catch(() => null);
      if (!rawKey) return null;
      const backend = indexedDbBackend();
      // Uma conta de cada vez: o que outra deixou (ex.: sessão que expirou sem sair) sai já.
      await wipeVaultRecords(backend, userId).catch(() => undefined);
      return createVault(userId, rawKey, backend).catch(() => null);
    })();
    vaults.set(userId, vault);
  }
  return vault;
};

/** Apaga do cofre os registos de outros donos (`keep`), ou tudo (sem `keep`). */
export const wipeVaultRecords = async (backend: VaultBackend, keepUserId?: string | null) => {
  const keep = keepUserId ? `${keepUserId}${SEP}` : null;
  const keys = await backend.keys('');
  await backend.remove(keep ? keys.filter(k => !k.startsWith(keep)) : keys);
};

/** Ao terminar a sessão ou trocar de conta: o que outra conta guardou sai do aparelho. */
export const wipeDeviceVault = async (keepUserId?: string | null): Promise<void> => {
  for (const userId of [...vaults.keys()]) if (userId !== keepUserId) vaults.delete(userId);
  if (!deviceVaultSupported()) return;
  await wipeVaultRecords(indexedDbBackend(), keepUserId).catch(() => undefined);
};
