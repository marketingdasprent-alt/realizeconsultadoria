import { afterEach, describe, expect, it } from 'vitest';
import type { MailMessage, MailSummary } from '../../types';
import {
  filterOffline,
  isListFolder,
  isRecent,
  keepOfflineMessage,
  mergeListPage,
  isKnownDraft,
  noteDrafts,
  offlineCutoff,
  offlineMailActive,
  readOfflineMessage,
  setOfflineMailAllowed,
  withFreshFlags,
} from '../offlineMail';

const NOW = Date.parse('2026-12-21T12:00:00Z');
const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

const mail = (id: string, daysAgo: number, extra: Partial<MailSummary> = {}): MailSummary => ({
  id,
  accountId: 'acc',
  threadId: null,
  from: { name: 'Ana Silva', email: 'ana@cliente.pt' },
  to: [{ name: null, email: 'geral@realize.pt' }],
  subject: `Assunto ${id}`,
  snippet: 'texto',
  date: day(daysAgo),
  unread: false,
  starred: false,
  hasAttachments: false,
  ...extra,
});

afterEach(() => setOfflineMailAllowed(false));

describe('cópia dos emails: regras', () => {
  it('só os últimos 30 dias contam', () => {
    expect(isRecent(day(29), NOW)).toBe(true);
    expect(isRecent(day(31), NOW)).toBe(false);
    expect(isRecent('não é data', NOW)).toBe(false);
    expect(offlineCutoff(NOW)).toBe(day(30));
  });

  it('só as pastas reais guardam lista (Por ler e Com estrela são vistas)', () => {
    expect(isListFolder('inbox')).toBe(true);
    expect(isListFolder('custom:abc')).toBe(true);
    expect(isListFolder('unread')).toBe(false);
    expect(isListFolder('drafts')).toBe(false);
    expect(isListFolder('trash')).toBe(false);
  });

  it('a cópia aparece com as marcas atuais da lista', () => {
    const cached = {
      ...mail('1', 1, { unread: true }),
      html: '<p>x</p>',
      text: 'x',
    } as MailMessage;
    const fresh = mail('1', 1, { unread: false, starred: true, labelIds: ['l1'] });
    expect(withFreshFlags(cached, fresh)).toMatchObject({
      unread: false,
      starred: true,
      labelIds: ['l1'],
      html: '<p>x</p>',
    });
  });
});

describe('lista guardada de uma pasta', () => {
  const cutoff = day(30);

  it('a primeira página substitui os mais recentes (apagados ou movidos saem)', () => {
    const stored = [mail('a', 0), mail('b', 1), mail('c', 5), mail('d', 10)];
    const page = [mail('a', 0, { unread: true }), mail('c', 5)];
    const merged = mergeListPage(stored, page, true, cutoff);
    expect(merged.map(m => m.id)).toEqual(['a', 'c', 'd']);
    expect(merged[0].unread).toBe(true);
  });

  it('as páginas seguintes só acrescentam, e o que passou dos 30 dias sai', () => {
    const stored = [mail('a', 0), mail('velho', 40)];
    const merged = mergeListPage(stored, [mail('b', 3), mail('c', 35)], false, cutoff);
    expect(merged.map(m => m.id)).toEqual(['a', 'b']);
  });

  it('primeira página vazia não apaga nada', () => {
    const stored = [mail('a', 0)];
    expect(mergeListPage(stored, [], true, cutoff).map(m => m.id)).toEqual(['a']);
  });
});

describe('pesquisa na cópia', () => {
  const lists = [
    [mail('1', 0, { subject: 'Fatura de dezembro' }), mail('2', 1, { unread: true })],
    [mail('1', 0, { subject: 'Fatura de dezembro' }), mail('3', 2, { starred: true })],
  ];

  it('procura no assunto, remetente e destinatários, sem repetidos', () => {
    expect(filterOffline(lists, 'fatura', 'inbox').map(m => m.id)).toEqual(['1']);
    expect(filterOffline(lists, 'ANA SILVA', 'inbox').map(m => m.id)).toEqual(['1', '2', '3']);
    expect(filterOffline(lists, 'geral@realize', null)).toHaveLength(3);
  });

  it('Por ler e Com estrela filtram as marcas', () => {
    expect(filterOffline(lists, 'ana', 'unread').map(m => m.id)).toEqual(['2']);
    expect(filterOffline(lists, 'ana', 'starred').map(m => m.id)).toEqual(['3']);
  });
});

describe('fora da app de Windows (ou num posto) nada se guarda', () => {
  it('sem cofre não lê nem guarda', async () => {
    setOfflineMailAllowed(true);
    expect(offlineMailActive()).toBe(false);
    const message = {
      ...mail('1', 0),
      html: null,
      text: 'x',
      cc: [],
      replyTo: [],
      attachments: [],
    };
    expect(await keepOfflineMessage('user', message as unknown as MailMessage)).toBe(false);
    expect(await readOfflineMessage('user', mail('1', 0))).toBeNull();
  });

  it('um rascunho da pesquisa em todas as pastas conta como rascunho', () => {
    expect(isKnownDraft({ accountId: 'acc', id: 'x', folderName: 'Rascunhos' })).toBe(true);
    expect(isKnownDraft({ accountId: 'acc', id: 'x', folderName: 'Entrada' })).toBe(false);
  });

  it('rascunhos nunca se guardam', async () => {
    noteDrafts([{ accountId: 'acc', id: 'rascunho' }]);
    const draft = { ...mail('rascunho', 0), html: null, text: 'x' } as unknown as MailMessage;
    expect(await keepOfflineMessage('user', draft)).toBe(false);
  });
});
