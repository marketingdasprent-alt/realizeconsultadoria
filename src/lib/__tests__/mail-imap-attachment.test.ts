// @vitest-environment node
// Anexo IMAP: vem já em base64 do servidor (BODY[parte]), sem descodificar e voltar a codificar
// (num anexo grande isso passava os 2 s de CPU da função: erro 546). Tudo simulado.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const imap = vi.hoisted(() => ({
  fetchOne: vi.fn(),
  download: vi.fn(),
}));
vi.mock('npm:imapflow@1.0.164', () => ({
  ImapFlow: class {
    usable = true;
    on() {}
    async connect() {}
    async logout() {}
    close() {}
    async list() {
      return [{ path: 'INBOX', specialUse: '\\Inbox', flags: new Set() }];
    }
    async getMailboxLock() {
      return { release() {} };
    }
    fetchOne = imap.fetchOne;
    download = imap.download;
  },
}));
vi.mock('npm:mailparser@3.7.1', () => ({ simpleParser: vi.fn() }));
vi.mock('npm:nodemailer@6.9.15', () => ({ default: { createTransport: vi.fn() } }));
vi.mock('../../../supabase/functions/_shared/mail-server/http.ts', () => ({
  errorMessage: (e: unknown) => String(e),
}));
import { createImapDriver } from '../../../supabase/functions/mail-api/drivers/imap';
import { mailError } from '../../../supabase/functions/_shared/mail/errors';

const cfg = {
  email: 'simulado@example.invalid',
  displayName: null,
  username: 'simulado',
  password: 'valor-ficticio',
  imapHost: 'imap.example.invalid',
  imapPort: 993,
  smtpHost: 'smtp.example.invalid',
  smtpPort: 465,
};

const latin1 = (text: string) => Uint8Array.from(text, c => c.charCodeAt(0));

const structure = (encoding: string) => ({
  uid: 7,
  bodyStructure: {
    childNodes: [
      { part: '1', type: 'text/plain', encoding: '7bit' },
      {
        part: '2',
        type: 'application/pdf',
        encoding,
        dispositionParameters: { filename: 'fatura.pdf' },
      },
    ],
  },
});

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  imap.fetchOne.mockReset();
  imap.download.mockReset();
  log = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => log.mockRestore());

const driver = () => createImapDriver(cfg, async () => mailError('reauth'));

describe('IMAP attachment', () => {
  it('pela parte (p:2): devolve o base64 do servidor sem as quebras de linha', async () => {
    imap.fetchOne
      .mockResolvedValueOnce(structure('base64'))
      .mockResolvedValueOnce({ uid: 7, bodyParts: new Map([['2', latin1('SGVs\r\nbG8=\r\n')]]) });
    const result = await driver().attachment('INBOX:7', 'p:2', null);
    expect(result).toEqual({ filename: 'fatura.pdf', mime: 'application/pdf', base64: 'SGVsbG8=' });
    expect(imap.fetchOne).toHaveBeenLastCalledWith(
      '7',
      { uid: true, bodyParts: ['2'] },
      { uid: true }
    );
    expect(imap.download).not.toHaveBeenCalled();
  });

  it('pelo nome do ficheiro: mesma via, e anexo sem base64 é codificado', async () => {
    imap.fetchOne
      .mockResolvedValueOnce(structure('7bit'))
      .mockResolvedValueOnce({ uid: 7, bodyParts: new Map([['2', latin1('Hello')]]) });
    const result = await driver().attachment('INBOX:7', '1', 'fatura.pdf');
    expect(result).toEqual({ filename: 'fatura.pdf', mime: 'application/pdf', base64: 'SGVsbG8=' });
    expect(imap.download).not.toHaveBeenCalled();
  });

  it('parte que não vem do servidor: «Anexo não encontrado»', async () => {
    imap.fetchOne
      .mockResolvedValueOnce(structure('base64'))
      .mockResolvedValueOnce({ uid: 7, bodyParts: new Map() });
    await expect(driver().attachment('INBOX:7', 'p:2', null)).rejects.toMatchObject({
      code: 'message_not_found',
    });
  });
});
