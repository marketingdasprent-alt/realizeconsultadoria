// IMAP + SMTP (iCloud, Yahoo, AOL e servidores próprios) com imapflow, mailparser e
// nodemailer pela compatibilidade Node do Deno.
//
// ATENÇÃO: o funcionamento destes pacotes (node:net/node:tls) no runtime Edge da Supabase
// tem de ser validado depois do deploy: ligação TLS à 993, STARTTLS na 143, envio pela 465
// (a Edge bloqueia 25 e 587) e tempos de resposta com caixas grandes.
//
// Cada pedido abre uma ligação, faz o trabalho e termina sempre com logout (finally).
// Ids de mensagem: "<pasta codificada>:<uid>"; page_token = menor UID já devolvido.

import { ImapFlow } from 'npm:imapflow@1.0.164';
import { simpleParser } from 'npm:mailparser@3.7.1';
import nodemailer from 'npm:nodemailer@6.9.15';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;
import { isMailError, mailError, type MailError } from '../../_shared/mail/errors.ts';
import {
  decodeImapMessageId,
  encodeImapMessageId,
  customImapFolders,
  resolveImapFolder,
  type ImapMailboxEntry,
} from '../../_shared/mail/folders.ts';
import {
  imapSnippet,
  imapSummary,
  parsedMailToMessage,
  pickImapSnippetPart,
  type ImapBodyNode,
  type ImapEnvelopeLike,
  type ImapSnippetPart,
  type ParsedAttachmentLike,
  type ParsedMailLike,
} from '../../_shared/mail/imap-parse.ts';
import {
  buildRawMessage,
  bytesToBase64,
  bytesToLatin1,
  decodeTransferEncoding,
  extractHeader,
  generateMessageId,
  utf8Decode,
} from '../../_shared/mail/mime.ts';
import {
  SEARCH_ALL_BUDGET_MS,
  imapSearchAllCriteria,
  imapSearchFolders,
  mergeSearchResults,
} from '../../_shared/mail/search-all.ts';
import type {
  MailDriver,
  MailListResult,
  MailSearchAllParams,
  MailSearchAllResult,
  MailSendParams,
  MailSummary,
} from '../../_shared/mail/types.ts';
import {
  PART_ATTACHMENT_PREFIX,
  buildLightMessage,
  planLightMessage,
} from '../../_shared/mail/imap-light.ts';
import { errorMessage } from '../../_shared/mail-server/http.ts';
import { isImapAuthFailure } from '../../_shared/mail/imap-auth.ts';
import { refusedAttachmentName, zipAttachedEmails } from '../../_shared/mail/refused-attachment.ts';

// ---------------------------------------------------------------- tipos mínimos dos pacotes

interface ImapFetchMessage {
  uid: number;
  flags?: Set<string>;
  envelope?: ImapEnvelopeLike & { messageId?: string };
  bodyStructure?: ImapBodyNode;
  internalDate?: Date | string;
  source?: Uint8Array;
  /** RFC822.SIZE (fetch com size: true). */
  size?: number;
  bodyParts?: Map<string, Uint8Array>;
  headers?: Uint8Array;
}

interface ImapLock {
  release(): void;
}

type FetchQuery = Record<string, unknown>;
type UidOption = { uid: true };

interface ImapClient {
  connect(): Promise<void>;
  logout(): Promise<void>;
  close(): void;
  on(event: 'error', listener: (error: unknown) => void): void;
  list(): Promise<ImapMailboxEntry[]>;
  getMailboxLock(path: string, options?: { readOnly?: boolean }): Promise<ImapLock>;
  status(path: string, query: { unseen?: boolean }): Promise<{ unseen?: number }>;
  search(query: Record<string, unknown>, options: UidOption): Promise<number[] | false>;
  fetch(range: string, query: FetchQuery, options: UidOption): AsyncIterable<ImapFetchMessage>;
  fetchOne(range: string, query: FetchQuery, options: UidOption): Promise<ImapFetchMessage | false>;
  messageFlagsAdd(range: string, flags: string[], options: UidOption): Promise<boolean>;
  messageFlagsRemove(range: string, flags: string[], options: UidOption): Promise<boolean>;
  messageMove(range: string, destination: string, options: UidOption): Promise<unknown>;
  mailboxCreate(path: string): Promise<unknown>;
  mailboxSubscribe(path: string): Promise<unknown>;
  mailboxRename(path: string, newPath: string): Promise<unknown>;
  mailboxDelete(path: string): Promise<unknown>;
  append(path: string, content: string, flags?: string[]): Promise<{ uid?: number } | false>;
  messageDelete(range: string, options: UidOption): Promise<boolean>;
  download(
    range: string,
    part: string,
    options: UidOption
  ): Promise<{ content: AsyncIterable<Uint8Array> }>;
}

/** Nó da estrutura MIME (imapflow bodyStructure). */
interface ImapBodyPart {
  part?: string;
  type?: string;
  parameters?: Record<string, string>;
  dispositionParameters?: Record<string, string>;
  /** Content-Transfer-Encoding (base64, quoted-printable…). */
  encoding?: string;
  childNodes?: ImapBodyPart[];
}

interface ParsedAttachmentWithContent extends ParsedAttachmentLike {
  content?: Uint8Array;
}

interface ParsedMail extends ParsedMailLike {
  attachments?: ParsedAttachmentWithContent[];
}

interface SmtpTransport {
  sendMail(mail: { envelope: { from: string; to: string[] }; raw: string }): Promise<unknown>;
  close(): void;
}

const ImapFlowClient = ImapFlow as unknown as new (options: Record<string, unknown>) => ImapClient;
const parseMail = simpleParser as unknown as (
  source: Uint8Array,
  options?: Record<string, unknown>
) => Promise<ParsedMail>;
const mailer = nodemailer as unknown as {
  createTransport(options: Record<string, unknown>): SmtpTransport;
};

// ---------------------------------------------------------------- configuração e ligação

export interface ImapAccountConfig {
  email: string;
  displayName: string | null;
  username: string;
  password: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
}

const SNIPPET_PART_MAX = 200_000;
/** Servidores que já guardam nos Enviados o que sai por SMTP (evita cópias duplicadas). */
const AUTO_SAVES_SENT =
  /(^|\.)(gmail\.com|googlemail\.com|office365\.com|outlook\.com|hotmail\.com)$/i;

/** A causa curta de uma falha de ligação (código, resposta do servidor), para o aviso e o registo. */
const connectCause = (error: unknown): string => {
  const e = (error ?? {}) as { code?: unknown; responseText?: unknown; message?: unknown };
  const text = String(e.responseText ?? e.code ?? e.message ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return text ? ` (${text})` : '';
};

const openClient = async (cfg: ImapAccountConfig): Promise<ImapClient> => {
  const client = new ImapFlowClient({
    host: cfg.imapHost,
    port: cfg.imapPort,
    // 993 = TLS implícito; na 143 o imapflow faz STARTTLS quando o servidor o anuncia.
    secure: cfg.imapPort !== 143,
    auth: { user: cfg.username, pass: cfg.password },
    logger: false,
    disableAutoIdle: true,
    // 8 s: quando o alojamento deixa a ligação sem resposta, a 2.ª tentativa vem mais cedo
    connectionTimeout: 8_000,
    greetingTimeout: 10_000,
    socketTimeout: 60_000,
  });
  // Sem listener, um erro de socket derrubava a função.
  client.on('error', error => console.warn('mail-api imap:', errorMessage(error)));
  await client.connect();
  return client;
};

/**
 * Aberturas de ligação em curso por servidor: o alojamento partilhado recusa muitas ligações do
 * mesmo IP ao mesmo tempo ("Não foi possível ligar"), por isso abrem-se no máximo 3 de cada vez
 * por servidor (nesta instância) e uma falha de ligação (não de palavra-passe) tenta-se uma vez
 * mais, passado um instante.
 */
const OPENING = new Map<string, number>();
const OPEN_WAITING = new Map<string, (() => void)[]>();
const MAX_OPENING_PER_HOST = 3;

const withOpenSlot = async <T>(host: string, task: () => Promise<T>): Promise<T> => {
  while ((OPENING.get(host) ?? 0) >= MAX_OPENING_PER_HOST) {
    await new Promise<void>(resolve =>
      OPEN_WAITING.set(host, [...(OPEN_WAITING.get(host) ?? []), resolve])
    );
  }
  OPENING.set(host, (OPENING.get(host) ?? 0) + 1);
  try {
    return await task();
  } finally {
    OPENING.set(host, (OPENING.get(host) ?? 1) - 1);
    OPEN_WAITING.get(host)?.shift()?.();
  }
};

const openClientPaced = (cfg: ImapAccountConfig): Promise<ImapClient> =>
  withOpenSlot(cfg.imapHost, async () => {
    try {
      return await openClient(cfg);
    } catch (error) {
      if (isImapAuthFailure(error)) throw error;
      await new Promise(resolve => setTimeout(resolve, 800));
      return await openClient(cfg);
    }
  });

/** Erro de envio SMTP → mensagem que diz o motivo (em vez de um "recusou o envio" genérico). */
const smtpFailure = (error: unknown): MailError => {
  const e = (error ?? {}) as {
    code?: unknown;
    response?: unknown;
    responseCode?: unknown;
    message?: unknown;
  };
  const code = typeof e.code === 'string' ? e.code : '';
  if (code === 'EAUTH')
    return mailError(
      'smtp_failed',
      'O servidor SMTP recusou as credenciais. Confirme a palavra-passe de aplicação.'
    );
  // Só "Não foi possível ligar" quando falhou antes de enviar (a caixa de saída repete esses).
  // Ligação que caiu a meio (ex.: o servidor demorou >60 s a confirmar um email grande) pode já
  // ter entregue o email: não se repete, senão o destinatário recebia várias cópias.
  if (isConnectPhase(error))
    return mailError(
      'smtp_failed',
      `Não foi possível ligar ao servidor de envio (${code}). Tente outra vez dentro de instantes.`
    );
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNRESET'].includes(code))
    return mailError(
      'smtp_failed',
      `A ligação ao servidor de envio caiu a meio (${code}). O email pode ter sido enviado: veja os Enviados antes de o enviar outra vez.`
    );
  const refusedFile = refusedAttachmentName(error);
  if (refusedFile)
    return mailError(
      'smtp_failed',
      `O servidor de envio não aceita o anexo "${refusedFile.slice(0, 120)}" por ser desse tipo de ficheiro. Retire esse anexo e envie outra vez.`
    );
  // 552 / "size": o servidor de envio (ou o de quem recebe) não aceita um email tão grande
  if (
    e.responseCode === 552 ||
    /message (size|too (big|large))|exceeds.{0,40}size|size limit|too large/i.test(
      String(e.response ?? e.message ?? '')
    )
  )
    return mailError(
      'too_large',
      'O servidor de envio recusou o email por ser grande demais. Envie menos anexos (ou reduza-os) e tente outra vez.'
    );
  const reason = String(e.response ?? e.message ?? '')
    .replace(/\s+/g, ' ')
    .slice(0, 160);
  const status = typeof e.responseCode === 'number' ? ` (${e.responseCode})` : '';
  return mailError(
    'smtp_failed',
    `O servidor SMTP recusou o envio${status}${reason ? `: ${reason}` : ''}.`
  );
};

/**
 * Falha ao ligar (antes de qualquer envio): pode repetir-se sem duplicar o email. O nodemailer
 * marca todos os erros de ligação com command 'CONN', também os que acontecem depois do DATA
 * (timeout do socket), por isso conta só a recusa/DNS e os timeouts da ligação e da saudação.
 */
function isConnectPhase(error: unknown): boolean {
  const e = (error ?? {}) as { code?: unknown; message?: unknown };
  if (['ECONNREFUSED', 'EDNS'].includes(String(e.code))) return true;
  return /connection timeout|greeting never received/i.test(String(e.message ?? ''));
}

/** Emails maiores que isto abrem sem descarregar os anexos (só texto, HTML e imagens pequenas):
 * analisar o email inteiro gasta CPU (a função tem um limite) e a maioria do peso são anexos. */
const LIGHT_OPEN_ABOVE = 300_000;

/** Nó da estrutura com este número de parte. */
const findPart = (root: ImapBodyPart | undefined, part: string): ImapBodyPart | null => {
  if (!root) return null;
  if (root.part === part) return root;
  for (const child of root.childNodes ?? []) {
    const found = findPart(child, part);
    if (found) return found;
  }
  return null;
};

/** Testa as credenciais (connect-imap). */
export const testImapLogin = async (cfg: ImapAccountConfig): Promise<void> => {
  let client: ImapClient;
  try {
    client = await openClient(cfg);
  } catch (error) {
    console.warn('mail-api imap: login falhou', errorMessage(error));
    throw mailError(
      'imap_login_failed',
      isImapAuthFailure(error)
        ? undefined
        : `Não foi possível ligar a ${cfg.imapHost}:${cfg.imapPort}. Confirme o servidor e a porta.`
    );
  }
  try {
    await client.logout();
  } catch {
    client.close();
  }
};

// ---------------------------------------------------------------- reserva de ligações

/**
 * Ligações IMAP abertas, reaproveitadas enquanto o worker da função estiver vivo: abrir
 * (TLS + login) custa 1–3 s e cada clique no Webmail é um pedido novo. Uma ligação por
 * caixa, com as operações em fila; fecha ao fim de IDLE_MS sem uso.
 */
interface PooledClient {
  client: ImapClient;
  queue: Promise<unknown>;
  idle: ReturnType<typeof setTimeout> | null;
}
const POOL = new Map<string, PooledClient>();
const IDLE_MS = 90_000;

/** Chave da ligação (a palavra-passe entra só como hash, para uma mudança abrir outra). */
const poolKey = (cfg: ImapAccountConfig) => {
  let hash = 0;
  for (const char of cfg.password) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `${cfg.username}@${cfg.imapHost}:${cfg.imapPort}#${hash}`;
};

const isUsable = (client: ImapClient) => (client as { usable?: boolean }).usable !== false;

const dropPooled = (key: string) => {
  const entry = POOL.get(key);
  if (!entry) return;
  POOL.delete(key);
  if (entry.idle) clearTimeout(entry.idle);
  entry.client.logout().catch(() => entry.client.close());
};

// ---------------------------------------------------------------- driver

export const createImapDriver = (
  cfg: ImapAccountConfig,
  onAuthFailure: () => Promise<MailError>
): MailDriver => {
  const key = poolKey(cfg);

  const acquire = async (): Promise<{ entry: PooledClient; reused: boolean }> => {
    const pooled = POOL.get(key);
    if (pooled && isUsable(pooled.client)) return { entry: pooled, reused: true };
    if (pooled) dropPooled(key);
    let client: ImapClient;
    try {
      client = await openClientPaced(cfg);
    } catch (error) {
      if (isImapAuthFailure(error)) throw await onAuthFailure();
      console.error(`mail-api imap: sem ligação ${cfg.imapHost}:`, errorMessage(error));
      throw mailError(
        'provider_error',
        `Não foi possível ligar a ${cfg.imapHost}${connectCause(error)}.`
      );
    }
    const entry: PooledClient = { client, queue: Promise.resolve(), idle: null };
    POOL.set(key, entry);
    return { entry, reused: false };
  };

  const run = <T>(entry: PooledClient, fn: (client: ImapClient) => Promise<T>): Promise<T> => {
    if (entry.idle) clearTimeout(entry.idle);
    const result = entry.queue.then(() => fn(entry.client));
    entry.queue = result.catch(() => undefined);
    entry.queue.then(() => {
      if (POOL.get(key) !== entry) return;
      if (entry.idle) clearTimeout(entry.idle);
      entry.idle = setTimeout(() => dropPooled(key), IDLE_MS);
    });
    return result;
  };

  const withClient = async <T>(fn: (client: ImapClient) => Promise<T>): Promise<T> => {
    const { entry, reused } = await acquire();
    try {
      return await run(entry, fn);
    } catch (error) {
      // Erros de negócio passam; um erro de ligação numa ligação reaproveitada (o servidor
      // fechou-a entretanto) tenta uma vez com uma ligação nova.
      if (isMailError(error)) throw error;
      const dead = !isUsable(entry.client);
      dropPooled(key);
      // Só se a ligação morreu (o pedido não chegou a ser feito), para não repetir operações.
      if (!reused || !dead) throw error;
      const fresh = await acquire();
      return run(fresh.entry, fn);
    }
  };

  const withMailbox = async <T>(
    client: ImapClient,
    path: string,
    readOnly: boolean,
    fn: () => Promise<T>
  ): Promise<T> => {
    let lock: ImapLock;
    try {
      lock = await client.getMailboxLock(path, { readOnly });
    } catch {
      throw mailError('message_not_found');
    }
    try {
      return await fn();
    } finally {
      lock.release();
    }
  };

  const ref = (messageId: string) => {
    const decoded = decodeImapMessageId(messageId);
    if (!decoded) throw mailError('message_not_found');
    return decoded;
  };

  /** Pré-visualizações: uma leitura de BODY[parte] por número de parte (sem marcar como lida). */
  const fetchSnippets = async (client: ImapClient, items: ImapFetchMessage[]) => {
    const out = new Map<number, string>();
    const groups = new Map<string, { uid: number; info: ImapSnippetPart }[]>();
    for (const item of items) {
      const info = pickImapSnippetPart(item.bodyStructure);
      if (!info || info.size > SNIPPET_PART_MAX) continue;
      groups.set(info.part, [...(groups.get(info.part) ?? []), { uid: item.uid, info }]);
    }
    try {
      for (const [part, list] of groups) {
        const byUid = new Map(list.map(x => [x.uid, x.info]));
        const range = list.map(x => x.uid).join(',');
        for await (const msg of client.fetch(
          range,
          { uid: true, bodyParts: [part] },
          { uid: true }
        )) {
          const bytes = msg.bodyParts?.get(part) ?? msg.bodyParts?.get(part.toLowerCase());
          const info = byUid.get(msg.uid);
          if (bytes && info) out.set(msg.uid, imapSnippet(bytes, info));
        }
      }
    } catch (error) {
      console.warn('mail-api imap: sem pré-visualizações', errorMessage(error));
    }
    return out;
  };

  const loadParsed = (client: ImapClient, messageId: string) => {
    const { path, uid } = ref(messageId);
    return withMailbox(client, path, true, async () => {
      const msg = await client.fetchOne(
        String(uid),
        { uid: true, source: true, flags: true, internalDate: true },
        { uid: true }
      );
      if (!msg || !msg.source) throw mailError('message_not_found');
      // Opções por omissão do mailparser: imagens inline (cid:) passam a data: URLs no HTML.
      const parsed = await parseMail(msg.source, { skipTextToHtml: true, skipTextLinks: true });
      return { parsed, msg };
    });
  };

  /**
   * Um anexo já em base64, tal como está no servidor (BODY[parte]). Antes descarregava-se
   * descodificado e voltava-se a codificar em JS: num anexo de vários MB isso passava os 2 s de
   * CPU da função (erro 546, "O servidor de email não respondeu").
   */
  const partBase64 = async (client: ImapClient, uid: number, node: ImapBodyPart) => {
    const part = node.part ?? '1';
    const msg = await client.fetchOne(String(uid), { uid: true, bodyParts: [part] }, { uid: true });
    const raw = msg
      ? (msg.bodyParts?.get(part) ?? msg.bodyParts?.get(part.toLowerCase()))
      : undefined;
    if (!raw) throw mailError('message_not_found', 'Anexo não encontrado.');
    const encoding = (node.encoding ?? '').toLowerCase();
    // Anexo grande: fica registado o tamanho (para ligar a um 546 por CPU, se ainda acontecer)
    if (raw.length > 4_000_000) console.warn(`mail-api imap: anexo grande, ${raw.length} bytes`);
    return encoding === 'base64'
      ? bytesToLatin1(raw).replace(/\s+/g, '')
      : bytesToBase64(decodeTransferEncoding(raw, encoding));
  };

  /**
   * Email grande (normalmente por causa dos anexos): só o texto, o HTML e as imagens pequenas
   * da assinatura; os anexos ficam na lista e descarregam-se ao abrir. null = email pequeno
   * (lê-se inteiro, como sempre).
   */
  const loadLight = (client: ImapClient, messageId: string) => {
    const { path, uid } = ref(messageId);
    return withMailbox(client, path, true, async () => {
      const head = await client.fetchOne(
        String(uid),
        {
          uid: true,
          size: true,
          flags: true,
          envelope: true,
          bodyStructure: true,
          internalDate: true,
          headers: ['references'],
        },
        { uid: true }
      );
      if (!head) throw mailError('message_not_found');
      if ((head.size ?? 0) <= LIGHT_OPEN_ABOVE || !head.bodyStructure) return null;
      const plan = planLightMessage(head.bodyStructure);
      const parts = [plan.text, plan.html, ...plan.htmlMore, ...plan.inline]
        .filter((item): item is NonNullable<typeof item> => !!item)
        .map(item => item.part);
      const bodies = parts.length
        ? await client.fetchOne(String(uid), { uid: true, bodyParts: parts }, { uid: true })
        : null;
      const read = (part: string) =>
        (bodies && (bodies.bodyParts?.get(part) ?? bodies.bodyParts?.get(part.toLowerCase()))) ||
        undefined;
      return buildLightMessage({
        id: messageId,
        plan,
        envelope: head.envelope,
        flags: head.flags,
        internalDate: head.internalDate,
        references: head.headers ? extractHeader(utf8Decode(head.headers), 'References') : null,
        read,
      });
    });
  };

  /**
   * Só a parte do anexo (sem descarregar e ler o email inteiro): procura na estrutura a única
   * parte com esse nome de ficheiro. Nome repetido, sem nome ou erro: null (usa-se o caminho
   * completo, que nunca entrega o anexo errado).
   */
  const quickAttachment = (client: ImapClient, messageId: string, filename: string) => {
    const { path, uid } = ref(messageId);
    return withMailbox(client, path, true, async () => {
      const msg = await client.fetchOne(
        String(uid),
        { uid: true, bodyStructure: true },
        { uid: true }
      );
      const leaves: ImapBodyPart[] = [];
      const walk = (node?: ImapBodyPart) => {
        if (!node) return;
        if (node.childNodes?.length) node.childNodes.forEach(walk);
        else leaves.push(node);
      };
      walk(
        msg ? (msg as ImapFetchMessage & { bodyStructure?: ImapBodyPart }).bodyStructure : undefined
      );
      const named = leaves.filter(
        node => (node.dispositionParameters?.filename ?? node.parameters?.name) === filename
      );
      if (named.length !== 1 || !named[0].part) return null;
      return {
        filename,
        mime: (named[0].type ?? 'application/octet-stream').toLowerCase(),
        base64: await partBase64(client, uid, named[0]),
      };
    });
  };

  /**
   * Apaga de vez só se for mesmo um rascunho (marca Draft ou está na pasta de rascunhos): um id
   * trocado nunca pode apagar sem volta um email verdadeiro.
   */
  const deleteIfDraft = (client: ImapClient, path: string, uid: number) =>
    withMailbox(client, path, false, async () => {
      const draftsPath = resolveImapFolder('drafts', await client.list());
      const msg = await client.fetchOne(String(uid), { uid: true, flags: true }, { uid: true });
      // Já não existe: normalmente outra gravação já o substituiu (o rascunho mais novo pode ter
      // ficado). Fica no registo, para se ver quando um envio não apaga o rascunho certo.
      if (!msg) {
        console.warn('mail-api imap: rascunho a apagar já não existe', path, uid);
        return;
      }
      const isDraft =
        [...(msg.flags ?? [])].some(flag => flag.toLowerCase() === '\\draft') ||
        (!!draftsPath && draftsPath === path);
      if (!isDraft) {
        console.warn('mail-api imap: recusado apagar um email que não é rascunho', path, uid);
        return;
      }
      await client.messageDelete(String(uid), { uid: true });
    });

  const setFlag = (messageId: string, flag: string, on: boolean) =>
    withClient(async client => {
      const { path, uid } = ref(messageId);
      await withMailbox(client, path, false, async () => {
        if (on) await client.messageFlagsAdd(String(uid), [flag], { uid: true });
        else await client.messageFlagsRemove(String(uid), [flag], { uid: true });
      });
    });

  return {
    list({ folder, query, pageToken, limit, withoutSnippets, folderId }) {
      return withClient(async client => {
        const empty: MailListResult = { messages: [], next_page_token: null };
        const before = pageToken ? Number(pageToken) : null;
        if (before !== null && (!Number.isInteger(before) || before <= 1)) return empty;

        // A Entrada é sempre "INBOX": poupa o LIST de todas as pastas (um pedido a menos).
        // Pasta da pessoa: o caminho vem do próprio servidor (lista de pastas).
        if (folderId) folder = 'inbox';
        let path = folderId
          ? folderId
          : folder === 'inbox' || folder === 'unread'
            ? 'INBOX'
            : resolveImapFolder(folder, await client.list());
        // Sem pasta \Flagged: marcadas = \Flagged na INBOX.
        const flaggedSearch = folder === 'starred' && !path;
        if (flaggedSearch) path = 'INBOX';
        if (!path) return empty;
        const mailbox = path;

        return withMailbox(client, mailbox, true, async () => {
          const criteria: Record<string, unknown> = {};
          if (before) criteria.uid = `1:${before - 1}`;
          if (flaggedSearch) criteria.flagged = true;
          if (folder === 'unread') criteria.seen = false;
          if (query) criteria.or = [{ subject: query }, { from: query }, { body: query }];
          if (!Object.keys(criteria).length) criteria.all = true;

          const found = await client.search(criteria, { uid: true });
          const uids = (Array.isArray(found) ? found : []).sort((a, b) => b - a);
          const page = uids.slice(0, limit);
          if (!page.length) return empty;

          const items: ImapFetchMessage[] = [];
          for await (const msg of client.fetch(
            page.join(','),
            { uid: true, flags: true, envelope: true, bodyStructure: true, internalDate: true },
            { uid: true }
          )) {
            items.push(msg);
          }
          const snippets = withoutSnippets
            ? new Map<number, string>()
            : await fetchSnippets(client, items);
          items.sort((a, b) => b.uid - a.uid);

          return {
            messages: items.map(m =>
              imapSummary({
                id: encodeImapMessageId(mailbox, m.uid),
                envelope: m.envelope,
                flags: m.flags,
                internalDate: m.internalDate,
                bodyStructure: m.bodyStructure,
                snippet: snippets.get(m.uid),
              })
            ),
            next_page_token: uids.length > limit ? String(page[page.length - 1]) : null,
          };
        });
      });
    },

    /**
     * Pesquisa em todas as pastas, uma a uma na mesma ligação (só leitura). Por pasta: os UIDs
     * mais recentes que acertam, o envelope e a estrutura (sem pré-visualizações). Uma pasta que
     * falha não deita a pesquisa abaixo (partial); ao acabar o tempo devolve o que já tem.
     */
    searchAll({ query, includeBody, limit }: MailSearchAllParams): Promise<MailSearchAllResult> {
      return withClient(async client => {
        const started = Date.now();
        const folders = imapSearchFolders(await client.list());
        const criteria = imapSearchAllCriteria(query, includeBody);
        const groups: MailSummary[][] = [];
        let partial = false;
        let capped = false;
        let searched = 0;

        const searchFolder = (folder: { path: string; name: string }) =>
          withMailbox(client, folder.path, true, async () => {
            const found = await client.search(criteria, { uid: true });
            const uids = (Array.isArray(found) ? found : []).sort((a, b) => b - a);
            const page = uids.slice(0, limit);
            if (!page.length) return { messages: [] as MailSummary[], capped: false };
            const items: ImapFetchMessage[] = [];
            for await (const msg of client.fetch(
              page.join(','),
              { uid: true, flags: true, envelope: true, bodyStructure: true, internalDate: true },
              { uid: true }
            )) {
              items.push(msg);
            }
            return {
              capped: uids.length > limit,
              messages: items.map(m => ({
                ...imapSummary({
                  id: encodeImapMessageId(folder.path, m.uid),
                  envelope: m.envelope,
                  flags: m.flags,
                  internalDate: m.internalDate,
                  bodyStructure: m.bodyStructure,
                }),
                folder_name: folder.name,
              })),
            };
          });

        for (const folder of folders) {
          const remaining = SEARCH_ALL_BUDGET_MS - (Date.now() - started);
          if (remaining <= 1_000) {
            partial = true;
            break;
          }
          const work = searchFolder(folder);
          let timer: ReturnType<typeof setTimeout> | undefined;
          try {
            const result = await Promise.race([
              work,
              new Promise<'timeout'>(resolve => {
                timer = setTimeout(() => resolve('timeout'), remaining);
              }),
            ]);
            if (result === 'timeout') {
              // Ficou um pedido pendente nesta ligação: fecha-se, para não bloquear os seguintes
              work.catch(() => undefined);
              dropPooled(key);
              partial = true;
              break;
            }
            searched += 1;
            groups.push(result.messages);
            capped = capped || result.capped;
          } catch (error) {
            // Esta pasta não se conseguiu pesquisar: segue para a seguinte
            console.warn(
              'mail-api imap: pesquisa em todas as pastas, pasta falhou',
              errorMessage(error)
            );
            partial = true;
            if (!isUsable(client)) break;
          } finally {
            clearTimeout(timer);
          }
        }

        // Nenhuma pasta se pesquisou: é uma falha, não uma pesquisa sem resultados
        if (!searched && folders.length)
          throw mailError('provider_error', 'Não foi possível pesquisar nas pastas desta caixa.');
        const merged = mergeSearchResults(groups, limit);
        return {
          messages: merged.messages,
          truncated: merged.truncated || capped,
          partial,
        };
      });
    },

    get(messageId) {
      return withClient(async client => {
        const light = await loadLight(client, messageId);
        if (light) return light;
        const { parsed, msg } = await loadParsed(client, messageId);
        return parsedMailToMessage(parsed, {
          id: messageId,
          flags: msg.flags,
          internalDate: msg.internalDate,
        });
      });
    },

    attachmentsMany(messageId, items) {
      // Sem ler o email inteiro (o analisador de MIME num email com 100+ anexos passava o limite
      // de CPU da função): pela estrutura acham-se as partes dos anexos e descarregam-se em bruto,
      // já em base64 como estão no servidor — entram assim no email novo, sem recodificar.
      return withClient(async client => {
        const { path, uid } = ref(messageId);
        return withMailbox(client, path, true, async () => {
          const head = await client.fetchOne(
            String(uid),
            { uid: true, bodyStructure: true },
            { uid: true }
          );
          const leaves: ImapBodyPart[] = [];
          const walk = (node?: ImapBodyPart) => {
            if (!node) return;
            if (node.childNodes?.length) node.childNodes.forEach(walk);
            else leaves.push(node);
          };
          walk(head ? (head.bodyStructure as ImapBodyPart | undefined) : undefined);
          const nameOf = (node: ImapBodyPart) =>
            (node.dispositionParameters?.filename ?? node.parameters?.name)?.trim() || null;
          const used = new Set<string>();
          const picked = items.map(item => {
            const wanted = item.id.startsWith(PART_ATTACHMENT_PREFIX)
              ? item.id.slice(PART_ATTACHMENT_PREFIX.length)
              : null;
            const node =
              (wanted ? leaves.find(n => (n.part ?? '1') === wanted) : undefined) ??
              leaves.find(
                n => !used.has(n.part ?? '1') && nameOf(n) === (item.filename?.trim() || null)
              );
            if (!node)
              throw mailError(
                'message_not_found',
                `Anexo não encontrado: ${item.filename ?? 'anexo'}`
              );
            used.add(node.part ?? '1');
            return { node, item };
          });
          const out: { filename: string; mime: string; base64: string }[] = [];
          for (let i = 0; i < picked.length; i += 25) {
            const batch = picked.slice(i, i + 25);
            const parts = batch.map(({ node }) => node.part ?? '1');
            const msg = await client.fetchOne(
              String(uid),
              { uid: true, bodyParts: parts },
              { uid: true }
            );
            for (const { node, item } of batch) {
              const part = node.part ?? '1';
              const raw = msg
                ? (msg.bodyParts?.get(part) ?? msg.bodyParts?.get(part.toLowerCase()))
                : undefined;
              if (!raw)
                throw mailError(
                  'message_not_found',
                  `Anexo não encontrado: ${item.filename ?? 'anexo'}`
                );
              const encoding = ((node as { encoding?: string }).encoding ?? '').toLowerCase();
              out.push({
                filename: nameOf(node) ?? item.filename ?? 'anexo',
                mime: (node.type ?? 'application/octet-stream').toLowerCase(),
                base64:
                  encoding === 'base64'
                    ? bytesToLatin1(raw).replace(/\s+/g, '')
                    : bytesToBase64(decodeTransferEncoding(raw, encoding)),
              });
            }
          }
          return out;
        });
      });
    },

    attachment(messageId, attachmentId, filename) {
      return withClient(async client => {
        // Email aberto pelo caminho leve: o id é a parte do anexo
        if (attachmentId.startsWith(PART_ATTACHMENT_PREFIX)) {
          const part = attachmentId.slice(PART_ATTACHMENT_PREFIX.length);
          if (!/^[\d.]+$/.test(part)) throw mailError('bad_request');
          const { path, uid } = ref(messageId);
          return withMailbox(client, path, true, async () => {
            const msg = await client.fetchOne(
              String(uid),
              { uid: true, bodyStructure: true },
              { uid: true }
            );
            const node = findPart(msg ? msg.bodyStructure : undefined, part);
            if (!node) throw mailError('message_not_found', 'Anexo não encontrado.');
            return {
              filename:
                (node.dispositionParameters?.filename ?? node.parameters?.name)?.trim() ||
                filename ||
                'anexo',
              mime: (node.type ?? 'application/octet-stream').toLowerCase(),
              base64: await partBase64(client, uid, node),
            };
          });
        }
        if (filename) {
          const quick = await quickAttachment(client, messageId, filename).catch(error => {
            console.warn('mail-api imap: anexo por partes falhou', errorMessage(error));
            return null;
          });
          if (quick) return quick;
        }
        const { parsed } = await loadParsed(client, messageId);
        const attachment = parsed.attachments?.[Number(attachmentId)];
        if (!/^\d+$/.test(attachmentId) || !attachment?.content) {
          throw mailError('message_not_found', 'Anexo não encontrado.');
        }
        return {
          filename: attachment.filename?.trim() || 'anexo',
          mime: (attachment.contentType ?? 'application/octet-stream').toLowerCase(),
          base64: bytesToBase64(attachment.content),
        };
      });
    },

    async send(params: MailSendParams) {
      // Resposta: Message-ID e References do original para o cliente do destinatário agrupar.
      let inReplyTo: string | null = null;
      let references: string | null = null;
      const original = params.inReplyTo ? decodeImapMessageId(params.inReplyTo) : null;
      if (original) {
        try {
          await withClient(client =>
            withMailbox(client, original.path, true, async () => {
              const msg = await client.fetchOne(
                String(original.uid),
                { uid: true, envelope: true, headers: ['references'] },
                { uid: true }
              );
              if (!msg) return;
              inReplyTo = msg.envelope?.messageId ?? null;
              const previous = msg.headers
                ? extractHeader(utf8Decode(msg.headers), 'References')
                : null;
              references = inReplyTo ? [previous, inReplyTo].filter(Boolean).join(' ') : previous;
            })
          );
        } catch (error) {
          console.warn('mail-api imap: original da resposta indisponível', errorMessage(error));
        }
      }

      let base = {
        from: { name: cfg.displayName, email: cfg.email },
        to: params.to,
        cc: params.cc,
        bcc: params.bcc,
        subject: params.subject,
        text: params.text,
        html: params.html,
        inline: params.inline,
        // Já em base64 (do pedido ou da caixa de origem): não se volta a codificar
        attachments: params.attachments.map(a => ({
          filename: a.filename,
          mime: a.mime,
          base64: a.base64,
        })),
        inReplyTo,
        references,
        messageId: generateMessageId(cfg.email),
        date: new Date(),
      };

      // SMTP: o Bcc vai só no envelope, nunca no cabeçalho.
      const transport = mailer.createTransport({
        host: cfg.smtpHost,
        port: cfg.smtpPort,
        secure: true,
        auth: { user: cfg.username, pass: cfg.password },
        connectionTimeout: 15_000,
        greetingTimeout: 10_000,
        socketTimeout: 60_000,
      });
      const mailToSend = {
        envelope: {
          from: cfg.email,
          to: [...params.to, ...params.cc, ...params.bcc].map(a => a.email),
        },
        raw: buildRawMessage({ ...base, includeBcc: false }),
      };
      try {
        // No máximo 3 ligações em simultâneo ao mesmo servidor e, se a ligação falhar, mais uma
        // tentativa passado um instante (o alojamento partilhado recusa por vezes).
        const deliver = async () => {
          try {
            await transport.sendMail(mailToSend);
          } catch (error) {
            if (!isConnectPhase(error)) throw error;
            await new Promise(resolve => setTimeout(resolve, 1200));
            await transport.sendMail(mailToSend);
          }
        };
        await withOpenSlot(`smtp:${cfg.smtpHost}`, async () => {
          try {
            await deliver();
          } catch (error) {
            // Email anexado (.eml) recusado: o servidor não aceitou nada, por isso repetir com
            // ele dentro de um .zip não duplica o envio
            const refusedName = refusedAttachmentName(error);
            const zipped = refusedName && zipAttachedEmails(base.attachments, refusedName);
            if (!zipped) throw error;
            console.warn('mail-api smtp: email anexado recusado, segue em .zip');
            base = { ...base, attachments: zipped };
            mailToSend.raw = buildRawMessage({ ...base, includeBcc: false });
            await deliver();
          }
        });
      } catch (error) {
        console.error(
          'mail-api smtp: envio falhou',
          errorMessage(error),
          (error as { code?: unknown } | null)?.code ?? '',
          (error as { response?: unknown } | null)?.response ?? ''
        );
        throw smtpFailure(error);
      } finally {
        transport.close();
      }

      // Cópia nos Enviados (aqui o Bcc fica, como nos clientes de email). Grava-se antes de
      // responder: em fundo a tarefa era cortada pela Supabase e o email ficava fora dos Enviados.
      // Uma falha não desfaz o envio (o email já saiu), mas fica no registo.
      if (!AUTO_SAVES_SENT.test(cfg.smtpHost)) {
        await withClient(async client => {
          const sent = resolveImapFolder('sent', await client.list());
          if (!sent) {
            console.warn(`mail-api imap: sem pasta de Enviados em ${cfg.imapHost}`);
            return;
          }
          // Sem Bcc a cópia é igual ao que saiu: reutiliza-se (montar outra vez um email com
          // muitos anexos gastava o CPU da função, que era cortada a meio do envio)
          const copy = params.bcc.length
            ? buildRawMessage({ ...base, includeBcc: true })
            : mailToSend.raw;
          await client.append(sent, copy, ['\\Seen']);
        }).catch(error =>
          console.warn('mail-api imap: cópia nos Enviados falhou', errorMessage(error))
        );
      }
      return { id: null };
    },

    async saveDraft(params: MailSendParams, draftId: string | null) {
      const raw = buildRawMessage({
        from: { name: cfg.displayName, email: cfg.email },
        to: params.to,
        cc: params.cc,
        bcc: params.bcc,
        includeBcc: true,
        subject: params.subject,
        text: params.text,
        html: params.html,
        // Imagens da assinatura e da conversa citada (o html refere-as por cid:)
        inline: params.inline,
        // Já em base64 (do pedido ou da caixa de origem): não se volta a codificar
        attachments: params.attachments.map(a => ({
          filename: a.filename,
          mime: a.mime,
          base64: a.base64,
        })),
        inReplyTo: null,
        references: null,
        messageId: generateMessageId(cfg.email),
        date: new Date(),
      });
      return withClient(async client => {
        const drafts = resolveImapFolder('drafts', await client.list());
        if (!drafts) throw mailError('provider_error', 'A caixa não tem pasta de rascunhos.');
        const appended = await client.append(drafts, raw, ['\\Draft', '\\Seen']);
        // O anterior só sai depois de o novo estar guardado.
        const previous = draftId ? decodeImapMessageId(draftId) : null;
        if (previous) {
          await deleteIfDraft(client, previous.path, previous.uid).catch(() => undefined);
        }
        const uid = appended && appended.uid;
        return { id: uid ? encodeImapMessageId(drafts, uid) : '' };
      });
    },

    async deleteDraft(messageId: string) {
      const target = decodeImapMessageId(messageId);
      if (!target) return;
      await withClient(client => deleteIfDraft(client, target.path, target.uid));
    },

    setRead(messageId, read) {
      return setFlag(messageId, '\\Seen', read);
    },

    setStarred(messageId, starred) {
      return setFlag(messageId, '\\Flagged', starred);
    },

    trash(messageId) {
      return withClient(async client => {
        const { path, uid } = ref(messageId);
        const trashPath = resolveImapFolder('trash', await client.list());
        if (!trashPath) throw mailError('not_supported', 'Esta caixa não tem pasta de Lixo.');
        if (trashPath === path) return;
        await withMailbox(client, path, false, async () => {
          await client.messageMove(String(uid), trashPath, { uid: true });
        });
      });
    },

    // Sem agrupamento de conversas no IMAP: o leitor mostra só o email aberto.
    thread() {
      return Promise.resolve([]);
    },

    folders() {
      return withClient(async client => customImapFolders(await client.list()));
    },

    createFolder(name, parentId) {
      return withClient(async client => {
        const mailboxes = await client.list();
        const parent = parentId ? mailboxes.find(m => m.path === parentId) : null;
        if (parentId && !parent) throw mailError('bad_request');
        // Em servidores com prefixo (ex.: cPanel: "INBOX.Enviados") as pastas novas ficam também
        // sob esse prefixo; senão no topo.
        const sub = mailboxes.find(
          m => m.path.toUpperCase().startsWith('INBOX') && m.path.length > 5
        );
        const delimiter = parent?.delimiter || sub?.delimiter || mailboxes[0]?.delimiter || '/';
        const prefix =
          parent || !sub || sub.path.slice(5, 5 + delimiter.length) !== delimiter
            ? ''
            : sub.path.slice(0, 5) + delimiter;
        const path = parent ? `${parent.path}${delimiter}${name}` : `${prefix}${name}`;
        if (mailboxes.some(m => m.path.toLowerCase() === path.toLowerCase()))
          throw mailError('bad_request', 'Já existe uma pasta com esse nome.');
        await client.mailboxCreate(path);
        // Sem subscrever, alguns servidores não a mostram noutros programas
        await client.mailboxSubscribe(path).catch(() => undefined);
        return { id: path };
      });
    },

    renameFolder(folderId, name) {
      return withClient(async client => {
        const mailboxes = await client.list();
        const box = mailboxes.find(m => m.path === folderId);
        if (!box) throw mailError('bad_request', 'A pasta já não existe.');
        const delimiter = box.delimiter || '/';
        const cut = folderId.lastIndexOf(delimiter);
        const path = (cut >= 0 ? folderId.slice(0, cut + delimiter.length) : '') + name;
        if (path === folderId) return { id: folderId, moved: [] as [string, string][] };
        if (mailboxes.some(m => m.path.toLowerCase() === path.toLowerCase()))
          throw mailError('bad_request', 'Já existe uma pasta com esse nome.');
        await client.mailboxRename(folderId, path);
        await client.mailboxSubscribe(path).catch(() => undefined);
        const moved = mailboxes
          .filter(m => m.path === folderId || m.path.startsWith(folderId + delimiter))
          .map((m): [string, string] => [m.path, path + m.path.slice(folderId.length)]);
        return { id: path, moved };
      });
    },

    deleteFolder(folderId) {
      return withClient(async client => {
        const mailboxes = await client.list();
        const box = mailboxes.find(m => m.path === folderId);
        if (!box) return { removed: [] as string[] };
        const trash = resolveImapFolder('trash', mailboxes);
        if (!trash) throw mailError('not_supported', 'Esta caixa não tem pasta de Lixo.');
        const delimiter = box.delimiter || '/';
        // Subpastas primeiro; os emails vão para o Lixo (nunca se apagam de vez)
        const doomed = mailboxes
          .filter(m => m.path === folderId || m.path.startsWith(folderId + delimiter))
          .map(m => m.path)
          .sort((a, b) => b.length - a.length);
        for (const path of doomed) {
          await withMailbox(client, path, false, async () => {
            await client.messageMove('1:*', trash, { uid: true }).catch(() => undefined);
          }).catch(() => undefined);
          await client.mailboxDelete(path);
        }
        return { removed: doomed };
      });
    },

    move(messageId, folderId) {
      return withClient(async client => {
        const { path, uid } = ref(messageId);
        if (path === folderId) return;
        const exists = (await client.list()).some(m => m.path === folderId);
        if (!exists) throw mailError('bad_request', 'A pasta já não existe.');
        await withMailbox(client, path, false, async () => {
          await client.messageMove(String(uid), folderId, { uid: true });
        });
      });
    },

    unreadCount() {
      // STATUS INBOX (UNSEEN): não abre a pasta nem lê mensagens.
      return withClient(
        async client => (await client.status('INBOX', { unseen: true })).unseen ?? 0
      );
    },
  };
};
