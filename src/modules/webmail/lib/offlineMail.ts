// Cópia dos emails neste computador (como o Outlook), só na app Realize Mail para Windows e nunca
// num posto: os emails dos últimos 30 dias de cada pasta (texto, sem anexos) ficam no cofre
// cifrado do aparelho. Abrir um email que já tem cópia não espera pelo servidor, e a pesquisa
// mostra logo o que há na cópia enquanto o servidor procura. Tudo sai ao terminar a sessão.
//
// O conteúdo de um email não muda (no IMAP e no Gmail um rascunho gravado outra vez ganha id
// novo); o que muda são as marcas (lido, estrela, marcadores), que vêm sempre da lista fresca.
// Os rascunhos ficam de fora (no Microsoft 365 um rascunho editado mantém o id).
import { matchesTerm } from '@/modules/workspace/search/searchRules';
import {
  deviceVaultSupported,
  openDeviceVault,
  type DeviceVault,
} from '@/lib/encryptedDeviceStore';
import type { MailMessage, MailSummary } from '../types';

export const OFFLINE_DAYS = 30;
const DAY_MS = 86_400_000;
/** Emails maiores do que isto (texto + HTML, normalmente imagens embebidas) não se guardam. */
const MAX_MESSAGE_CHARS = 2_000_000;
/** Emails guardados na lista de cada pasta (para a pesquisa). */
const MAX_LIST = 3000;
/** Resultados da pesquisa na cópia. */
const MAX_RESULTS = 200;

const msgSpace = (accountId: string) => `msg:${accountId}`;
const listSpace = (accountId: string) => `list:${accountId}`;
const scanSpace = (accountId: string) => `scan:${accountId}`;
/** Pastas cuja lista se guarda (os filtros "Por ler" e "Com estrela" são vistas da Entrada). */
export const isListFolder = (folderKey: string) =>
  ['inbox', 'sent', 'archive'].includes(folderKey) || folderKey.startsWith('custom:');

let allowed = false;
/** Liga a cópia nesta sessão (a app de Windows, fora dos postos). */
export const setOfflineMailAllowed = (on: boolean) => {
  allowed = on;
};

/**
 * Ids vistos na pasta Rascunhos nesta sessão (também na lista guardada que aparece antes da do
 * servidor): nunca se guardam nem se abrem da cópia. Só chegam rascunhos ao ecrã pela pasta
 * Rascunhos e pela pesquisa em todas as pastas (com a pasta "Rascunhos"); as conversas do
 * Microsoft 365 deixam-nos de fora.
 */
const draftIds = new Set<string>();
const draftKey = (accountId: string, id: string) => `${accountId}:${id}`;
/** Nome da pasta Rascunhos na pesquisa em todas as pastas (FOLDER_NAME_DRAFTS no servidor). */
const DRAFTS_FOLDER_NAME = 'Rascunhos';
export const noteDrafts = (messages: Pick<MailSummary, 'accountId' | 'id'>[]) =>
  messages.forEach(m => draftIds.add(draftKey(m.accountId, m.id)));
export const isKnownDraft = (m: Pick<MailSummary, 'accountId' | 'id' | 'folderName'>) =>
  m.folderName === DRAFTS_FOLDER_NAME || draftIds.has(draftKey(m.accountId, m.id));

/** A cópia está ligada nesta sessão (app de Windows, fora dos postos)? */
export const offlineMailActive = () => allowed && deviceVaultSupported();

export const offlineVault = (userId: string | null | undefined): Promise<DeviceVault | null> =>
  allowed ? openDeviceVault(userId) : Promise.resolve(null);

export const offlineCutoff = (now = Date.now()) =>
  new Date(now - OFFLINE_DAYS * DAY_MS).toISOString();

/** Data em ISO (UTC), ou null se não se perceber. */
const isoDate = (value: string) => {
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};

export const isRecent = (date: string, now = Date.now()) => {
  const iso = isoDate(date);
  return !!iso && iso >= offlineCutoff(now);
};

/** A cópia com as marcas atuais da lista (lido, estrela, marcadores, reencaminhado). */
export const withFreshFlags = (message: MailMessage, summary: MailSummary): MailMessage => ({
  ...message,
  unread: summary.unread,
  starred: summary.starred,
  labelIds: summary.labelIds ?? message.labelIds,
  forwarded: summary.forwarded ?? message.forwarded,
  folderName: summary.folderName ?? message.folderName,
});

/**
 * O email tem imagens por mostrar (src="cid:…" sem a imagem)? Até 23/12 as imagens das assinaturas
 * com mais de 512 KB (Microsoft 365 e Gmail) ficavam assim, em branco, e apareciam como anexo: a
 * cópia dessas volta a pedir o email ao servidor e só serve se ele não responder.
 */
export const hasMissingInlineImages = (message: Pick<MailMessage, 'html'>) =>
  /\bsrc\s*=\s*["']?\s*cid:/i.test(message.html ?? '');

/** O email da cópia, ou null (sem cópia, rascunho, ou fora da app de Windows). */
export const readOfflineMessage = async (
  userId: string,
  summary: MailSummary
): Promise<MailMessage | null> => {
  if (isKnownDraft(summary)) return null;
  const vault = await offlineVault(userId);
  if (!vault) return null;
  const message = await vault.read<MailMessage>(msgSpace(summary.accountId), summary.id);
  if (!message || message.id !== summary.id || message.accountId !== summary.accountId) return null;
  return withFreshFlags(message, summary);
};

/** Guarda o email aberto ou descarregado (só os dos últimos 30 dias, sem rascunhos). */
export const keepOfflineMessage = async (
  userId: string,
  message: MailMessage,
  now = Date.now()
): Promise<boolean> => {
  const date = isoDate(message.date);
  if (!date || date < offlineCutoff(now) || isKnownDraft(message)) return false;
  if ((message.html?.length ?? 0) + (message.text?.length ?? 0) > MAX_MESSAGE_CHARS) return false;
  const vault = await offlineVault(userId);
  if (!vault) return false;
  return vault.write(msgSpace(message.accountId), message.id, date, message);
};

/** Ids dos emails desta caixa que já têm cópia. */
export const offlineMessageIds = async (userId: string, accountId: string) => {
  const vault = await offlineVault(userId);
  return vault ? vault.ids(msgSpace(accountId)) : new Set<string>();
};

/**
 * Junta uma página da lista à lista guardada da pasta. A primeira página é a verdade sobre os
 * mais recentes: o que estava guardado nesse intervalo e já não vem saiu da pasta (apagado ou
 * movido). Fica só o que é dos últimos 30 dias, mais recente primeiro.
 */
export const mergeListPage = (
  stored: MailSummary[],
  page: MailSummary[],
  firstPage: boolean,
  cutoff: string
): MailSummary[] => {
  const fresh = page.filter(m => (isoDate(m.date) ?? '') >= cutoff);
  const pageIds = new Set(page.map(m => m.id));
  const oldestInPage = page.reduce<string | null>((oldest, m) => {
    const iso = isoDate(m.date);
    return iso && (!oldest || iso < oldest) ? iso : oldest;
  }, null);
  const kept = stored.filter(m => {
    if (pageIds.has(m.id)) return false;
    const iso = isoDate(m.date) ?? '';
    if (iso < cutoff) return false;
    // Na primeira página, o que é mais recente do que o último dela e não veio já não está lá
    return !(firstPage && oldestInPage && iso >= oldestInPage);
  });
  return [...fresh, ...kept]
    .sort((a, b) => (isoDate(b.date) ?? '').localeCompare(isoDate(a.date) ?? ''))
    .slice(0, MAX_LIST);
};

interface StoredList {
  messages: MailSummary[];
}

/** Junta uma página de uma pasta à lista guardada dessa pasta. */
export const noteOfflineList = async (
  userId: string,
  accountId: string,
  folderKey: string,
  page: MailSummary[],
  firstPage: boolean,
  now = Date.now()
) => {
  if (!isListFolder(folderKey)) return;
  const vault = await offlineVault(userId);
  if (!vault) return;
  const mine = page.filter(m => m.accountId === accountId);
  const stored = (await vault.read<StoredList>(listSpace(accountId), folderKey))?.messages ?? [];
  // Primeira página vazia de uma caixa que respondeu: a pasta ficou vazia
  const messages =
    firstPage && !mine.length ? [] : mergeListPage(stored, mine, firstPage, offlineCutoff(now));
  await vault.write(listSpace(accountId), folderKey, new Date(now).toISOString(), { messages });
};

export const readOfflineList = async (userId: string, accountId: string, folderKey: string) => {
  const vault = await offlineVault(userId);
  if (!vault) return null;
  return (await vault.read<StoredList>(listSpace(accountId), folderKey))?.messages ?? null;
};

/** Onde procurar na cópia para a pasta aberta ('unread'/'starred' são vistas da Entrada). */
const searchFolders = (folderKey: string | null): string[] | null => {
  if (!folderKey || folderKey === 'starred') return null;
  if (folderKey === 'unread') return ['inbox'];
  return [folderKey];
};

/** Os da cópia que têm o termo (assunto, texto inicial, remetente ou destinatários). */
export const filterOffline = (
  lists: MailSummary[][],
  term: string,
  folderKey: string | null
): MailSummary[] => {
  const seen = new Set<string>();
  return lists
    .flat()
    .filter(m => (folderKey === 'unread' ? m.unread : folderKey === 'starred' ? m.starred : true))
    .filter(m =>
      matchesTerm(
        term,
        m.subject,
        m.snippet,
        m.from?.name,
        m.from?.email,
        ...m.to.flatMap(to => [to.name, to.email])
      )
    )
    .filter(m => !seen.has(`${m.accountId}:${m.id}`) && !!seen.add(`${m.accountId}:${m.id}`))
    .sort((a, b) => (isoDate(b.date) ?? '').localeCompare(isoDate(a.date) ?? ''))
    .slice(0, MAX_RESULTS);
};

/**
 * Pesquisa na cópia (resultado imediato enquanto o servidor procura). `folderKey` null: em todas
 * as pastas guardadas das caixas.
 */
export const searchOffline = async (
  userId: string,
  accountIds: string[],
  folderKey: string | null,
  term: string
): Promise<MailSummary[]> => {
  if (!term.trim()) return [];
  const vault = await offlineVault(userId);
  if (!vault) return [];
  const folders = searchFolders(folderKey);
  const lists: MailSummary[][] = [];
  for (const accountId of accountIds) {
    const keys = folders ?? [...(await vault.ids(listSpace(accountId)))];
    for (const key of keys) {
      const list = await vault.read<StoredList>(listSpace(accountId), key);
      if (list) lists.push(list.messages);
    }
  }
  return filterOffline(lists, term, folderKey);
};

/** Quando foi a última volta completa (30 dias) a esta pasta, em ms (0 = nunca). */
export const lastFullScan = async (userId: string, accountId: string, folderKey: string) => {
  const vault = await offlineVault(userId);
  return (await vault?.read<{ at: number }>(scanSpace(accountId), folderKey))?.at ?? 0;
};

export const markFullScan = async (
  userId: string,
  accountId: string,
  folderKey: string,
  now = Date.now()
) => {
  const vault = await offlineVault(userId);
  await vault?.write(scanSpace(accountId), folderKey, new Date(now).toISOString(), { at: now });
};

/**
 * Limpeza: sai o que passou dos 30 dias e tudo das caixas a que a pessoa já não tem acesso
 * (desligada, ou partilha retirada).
 */
export const pruneOffline = async (userId: string, accountIds: string[], now = Date.now()) => {
  const vault = await offlineVault(userId);
  if (!vault) return;
  await vault.removeOlderThan(offlineCutoff(now));
  const keep = new Set(accountIds);
  for (const prefix of ['msg:', 'list:', 'scan:']) {
    for (const space of await vault.spaces(prefix)) {
      // Espaço exato da caixa (o prefixo de removeSpaces apanharia caixas com o mesmo início)
      if (!keep.has(space.slice(prefix.length))) await vault.removeSpaces(`${space}|`);
    }
  }
};
