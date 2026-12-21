import { describe, expect, it } from 'vitest';
import {
  createVault,
  deviceVaultSupported,
  wipeVaultRecords,
  type SealedRecord,
  type VaultBackend,
} from '../encryptedDeviceStore';

const memoryBackend = () => {
  const rows = new Map<string, SealedRecord>();
  const backend: VaultBackend = {
    get: async key => rows.get(key),
    put: async record => void rows.set(record.key, record),
    keys: async prefix => [...rows.keys()].filter(k => k.startsWith(prefix)),
    keysOlderThan: async cutoff => [...rows.values()].filter(r => r.date < cutoff).map(r => r.key),
    remove: async keys => keys.forEach(k => rows.delete(k)),
  };
  return { rows, backend };
};

const KEY_A = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const KEY_B = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));

describe('cofre cifrado no aparelho', () => {
  it('guarda cifrado e lê de volta', async () => {
    const { rows, backend } = memoryBackend();
    const vault = await createVault('user-1', KEY_A, backend);
    expect(
      await vault.write('msg:acc', 'm1', '2026-12-20T10:00:00Z', { subject: 'Olá Realize' })
    ).toBe(true);
    const stored = rows.get('user-1|msg:acc|m1')!;
    // No disco não aparece o texto do email
    expect(new TextDecoder().decode(new Uint8Array(stored.data))).not.toContain('Realize');
    expect(await vault.read('msg:acc', 'm1')).toEqual({ subject: 'Olá Realize' });
    expect(await vault.read('msg:acc', 'nao-existe')).toBeNull();
  });

  it('outra conta não decifra o que esta guardou', async () => {
    const { rows, backend } = memoryBackend();
    const a = await createVault('user-a', KEY_A, backend);
    await a.write('msg:acc', 'm1', '2026-12-20T10:00:00Z', { subject: 'Privado' });
    // Mesmo copiado para o sítio da outra conta, não abre (chave e endereço diferentes)
    const b = await createVault('user-b', KEY_A, backend);
    rows.set('user-b|msg:acc|m1', { ...rows.get('user-a|msg:acc|m1')!, key: 'user-b|msg:acc|m1' });
    expect(await b.read('msg:acc', 'm1')).toBeNull();
    expect(rows.has('user-b|msg:acc|m1')).toBe(false);
    expect(await a.read('msg:acc', 'm1')).toEqual({ subject: 'Privado' });
  });

  it('com a chave trocada (outra conta do Windows) o registo antigo sai', async () => {
    const { rows, backend } = memoryBackend();
    await (
      await createVault('user-1', KEY_A, backend)
    ).write('msg:acc', 'm1', '2026-12-20', {
      a: 1,
    });
    const other = await createVault('user-1', KEY_B, backend);
    expect(await other.read('msg:acc', 'm1')).toBeNull();
    expect(rows.size).toBe(0);
  });

  it('lista ids, apaga espaços e o que passou do prazo, só do próprio dono', async () => {
    const { rows, backend } = memoryBackend();
    const a = await createVault('user-a', KEY_A, backend);
    const b = await createVault('user-b', KEY_A, backend);
    await a.write('msg:acc1', 'novo', '2026-12-20T00:00:00Z', 1);
    await a.write('msg:acc1', 'velho', '2026-10-01T00:00:00Z', 1);
    await a.write('msg:acc2', 'x', '2026-12-20T00:00:00Z', 1);
    await b.write('msg:acc1', 'velho', '2026-10-01T00:00:00Z', 1);
    expect([...(await a.ids('msg:acc1'))].sort()).toEqual(['novo', 'velho']);
    expect(await a.removeOlderThan('2026-11-21T00:00:00Z')).toBe(1);
    expect(rows.has('user-b|msg:acc1|velho')).toBe(true);
    await a.removeSpaces('msg:acc2');
    expect([...rows.keys()].sort()).toEqual(['user-a|msg:acc1|novo', 'user-b|msg:acc1|velho']);
  });

  it('ao sair ou trocar de conta, apaga o que é de outros donos (ou tudo)', async () => {
    const { rows, backend } = memoryBackend();
    await (await createVault('user-a', KEY_A, backend)).write('msg:x', '1', '2026-12-20', 1);
    await (await createVault('user-b', KEY_A, backend)).write('msg:x', '1', '2026-12-20', 1);
    await wipeVaultRecords(backend, 'user-b');
    expect([...rows.keys()]).toEqual(['user-b|msg:x|1']);
    await wipeVaultRecords(backend, null);
    expect(rows.size).toBe(0);
  });

  it('recusa chave com tamanho errado e utilizador inválido', async () => {
    const { backend } = memoryBackend();
    await expect(createVault('user-1', btoa('curta'), backend)).rejects.toThrow();
    await expect(createVault('a|b', KEY_A, backend)).rejects.toThrow();
    await expect(createVault('', KEY_A, backend)).rejects.toThrow();
  });

  it('fora da app de Windows não há cofre', () => {
    expect(deviceVaultSupported()).toBe(false);
  });
});
