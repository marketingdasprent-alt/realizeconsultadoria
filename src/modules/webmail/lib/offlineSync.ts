// Descarga da cópia dos emails em segundo plano (app de Windows): um email de cada vez, com pausas,
// para não pesar no servidor de email nem atrasar o que a pessoa abre. Fontes: as listas que o
// ecrã já vai buscando, a Entrada de uma caixa quando o número de por ler sobe, e uma volta
// completa (30 dias) a cada pasta uma vez por dia.
import { mailService, type MailError } from '../services/mailService';
import type { MailFolder, MailSummary } from '../types';
import {
  isKnownDraft,
  isRecent,
  keepOfflineMessage,
  lastFullScan,
  markFullScan,
  noteOfflineList,
  offlineMessageIds,
  offlineVault,
} from './offlineMail';

/** Pausa entre emails descarregados (o servidor de email e a pessoa primeiro). */
const GAP_MS = 400;
/** Servidor a pedir calma ou sem rede: espera antes de continuar. */
const BACKOFF_MS = 60_000;
/** Páginas por pasta numa volta completa (chega aos 30 dias na maioria das caixas). */
const MAX_SCAN_PAGES = 20;
/** Pastas da pessoa por caixa na volta completa. */
const MAX_CUSTOM_FOLDERS = 30;
const DAY_MS = 86_400_000;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>(resolve => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

const isPause = (error: MailError | null) =>
  !!error && (error.code === 'rate_limited' || error.code === 'unavailable');

/** Fila de emails por descarregar de um utilizador (um de cada vez, os mais recentes primeiro). */
class OfflineFetcher {
  private queue = new Map<string, MailSummary>();
  private stored = new Map<string, Set<string>>();
  private running = false;
  private stopped = false;

  constructor(readonly userId: string) {}

  private async storedIds(accountId: string) {
    let ids = this.stored.get(accountId);
    if (!ids) {
      ids = await offlineMessageIds(this.userId, accountId);
      this.stored.set(accountId, ids);
    }
    return ids;
  }

  async add(summaries: MailSummary[]) {
    if (this.stopped) return;
    for (const mail of summaries) {
      if (!isRecent(mail.date) || isKnownDraft(mail)) continue;
      if ((await this.storedIds(mail.accountId)).has(mail.id)) continue;
      this.queue.set(`${mail.accountId}:${mail.id}`, mail);
    }
    void this.run();
  }

  /** Já guardado por outro caminho (a pessoa abriu o email). */
  markStored(accountId: string, id: string) {
    this.stored.get(accountId)?.add(id);
    this.queue.delete(`${accountId}:${id}`);
  }

  forgetAccount(accountId: string) {
    this.stored.delete(accountId);
    for (const [key, mail] of this.queue) if (mail.accountId === accountId) this.queue.delete(key);
  }

  private next() {
    let newest: [string, MailSummary] | null = null;
    for (const entry of this.queue)
      if (!newest || entry[1].date.localeCompare(newest[1].date) > 0) newest = entry;
    return newest;
  }

  private async run() {
    if (this.running) return;
    this.running = true;
    try {
      for (let entry = this.next(); entry && !this.stopped; entry = this.next()) {
        const [key, mail] = entry;
        const { data, error } = await mailService.get(mail.accountId, mail.id);
        if (this.stopped) return;
        if (isPause(error)) {
          await sleep(BACKOFF_MS);
          continue;
        }
        this.queue.delete(key);
        if (data && (await keepOfflineMessage(this.userId, data)))
          (await this.storedIds(mail.accountId)).add(mail.id);
        await sleep(GAP_MS);
      }
    } finally {
      this.running = false;
    }
  }

  stop() {
    this.stopped = true;
    this.queue.clear();
  }
}

let fetcher: OfflineFetcher | null = null;

const fetcherFor = (userId: string) => {
  if (fetcher?.userId !== userId) {
    fetcher?.stop();
    fetcher = new OfflineFetcher(userId);
  }
  return fetcher;
};

/** Para a descarga (fim de sessão, posto, ou a janela principal fechou). */
export const stopOfflineSync = () => {
  fetcher?.stop();
  fetcher = null;
};

/** O email aberto já ficou guardado: sai da fila. */
export const noteOfflineStored = (userId: string, accountId: string, id: string) => {
  if (fetcher?.userId === userId) fetcher.markStored(accountId, id);
};

/**
 * Uma página de lista que o ecrã (ou a descarga) recebeu: atualiza a lista guardada da pasta e
 * põe na fila os emails que ainda não têm cópia.
 */
export const noteListPage = async (
  userId: string,
  folderKey: string,
  page: MailSummary[],
  firstPage: boolean,
  /** Só põe na fila (sem guardar lista): resultados de pesquisa, filtros. */
  queueOnly = false,
  /** Caixas que responderam a este pedido (uma sem emails na 1.ª página tem a pasta vazia). */
  answered: string[] = [...new Set(page.map(m => m.accountId))]
) => {
  if (!(await offlineVault(userId))) return;
  if (!queueOnly) {
    for (const accountId of answered)
      await noteOfflineList(
        userId,
        accountId,
        folderKey,
        page.filter(m => m.accountId === accountId),
        firstPage
      );
  }
  // Só os emails ainda não têm cópia vão para a fila (os rascunhos nunca).
  if (folderKey !== 'drafts') await fetcherFor(userId).add(page);
};

interface ScanTarget {
  folder: MailFolder;
  folderId: string | null;
  key: string;
}

/** As pastas de uma caixa que a cópia cobre (sem Rascunhos, Lixo e Spam). */
const scanTargets = async (accountId: string): Promise<ScanTarget[]> => {
  const fixed: ScanTarget[] = (['inbox', 'sent', 'archive'] as const).map(folder => ({
    folder,
    folderId: null,
    key: folder,
  }));
  const { data } = await mailService.folders(accountId);
  const custom = (data ?? []).slice(0, MAX_CUSTOM_FOLDERS).map(f => ({
    folder: 'inbox' as MailFolder,
    folderId: f.id,
    key: `custom:${f.id}`,
  }));
  return [...fixed, ...custom];
};

/** Lê a lista de uma pasta até aos 30 dias (ou só a primeira página) e trata dela. */
const readFolder = async (
  userId: string,
  accountId: string,
  target: ScanTarget,
  full: boolean,
  signal: AbortSignal
): Promise<'done' | 'pause' | 'skip'> => {
  let token: string | null = null;
  for (let page = 0; page < (full ? MAX_SCAN_PAGES : 1); page += 1) {
    if (signal.aborted) return 'pause';
    const { data, error } = await mailService.list(
      accountId,
      target.folder,
      '',
      token,
      target.folderId
    );
    if (isPause(error)) return 'pause';
    // Pasta que esta caixa não tem (ex.: Arquivo) ou outro erro: segue para a seguinte
    if (error || !data) return 'skip';
    await noteListPage(userId, target.key, data.messages, page === 0, false, [accountId]);
    const oldest = data.messages[data.messages.length - 1]?.date ?? '';
    token = data.nextPageToken;
    if (!token || !data.messages.length || !isRecent(oldest)) break;
    await sleep(1000, signal);
  }
  return 'done';
};

/** Volta completa às pastas que não a tiveram nas últimas 24 h. */
export const scanAccount = async (userId: string, accountId: string, signal: AbortSignal) => {
  for (const target of await scanTargets(accountId)) {
    if (signal.aborted) return;
    if (Date.now() - (await lastFullScan(userId, accountId, target.key)) < DAY_MS) continue;
    const result = await readFolder(userId, accountId, target, true, signal);
    if (result === 'pause') return;
    await markFullScan(userId, accountId, target.key);
    await sleep(2000, signal);
  }
};

/** Primeira página de algumas pastas (email novo, ou a volta de meia em meia hora). */
export const refreshFolders = async (
  userId: string,
  accountId: string,
  folders: MailFolder[],
  signal: AbortSignal
) => {
  for (const folder of folders) {
    if (signal.aborted) return;
    const result = await readFolder(
      userId,
      accountId,
      { folder, folderId: null, key: folder },
      false,
      signal
    );
    if (result === 'pause') return;
  }
};

/** Caixa que saiu (desligada ou sem acesso): esquece-a na fila. */
export const forgetOfflineAccount = (accountId: string) => fetcher?.forgetAccount(accountId);
