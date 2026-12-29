// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ sendMail: vi.fn(), append: vi.fn() }));
vi.mock('npm:imapflow@1.0.164', () => ({
  ImapFlow: class {
    on() {}
    connect = async () => undefined;
    logout = async () => undefined;
    close() {}
    list = async () => [{ path: 'Sent', name: 'Sent', specialUse: '\\Sent', flags: new Set() }];
    append = fake.append;
  },
}));
vi.mock('npm:mailparser@3.7.1', () => ({ simpleParser: vi.fn() }));
vi.mock('npm:nodemailer@6.9.15', () => ({
  default: { createTransport: () => ({ sendMail: fake.sendMail, close: () => undefined }) },
}));
vi.mock('../../../supabase/functions/_shared/mail-server/http.ts', () => ({
  errorMessage: (e: unknown) => String(e),
}));
import { createImapDriver } from '../../../supabase/functions/mail-api/drivers/imap';
import { mailError } from '../../../supabase/functions/_shared/mail/errors';
import { base64ToBytes, bytesToLatin1 } from '../../../supabase/functions/_shared/mail/mime';
import {
  refusedAttachmentName,
  zipAttachedEmails,
} from '../../../supabase/functions/_shared/mail/refused-attachment';

const refusal = (file: string) =>
  Object.assign(new Error('Message failed'), {
    code: 'EMESSAGE',
    responseCode: 550,
    response: `550 Attached file '${file}' has disallowed extension.`,
  });
const file = (filename: string, mime: string, text: string) => ({
  filename,
  mime,
  base64: btoa(text),
});
const eml = file('mensagem.eml', 'message/rfc822', 'Subject: original\r\n\r\nola');
const pdf = file('apolice.pdf', 'application/pdf', 'pdf');

const send = (attachments: (typeof eml)[]) =>
  createImapDriver(
    {
      email: 'simulado@example.invalid',
      displayName: null,
      username: 'simulado',
      password: 'valor-ficticio',
      imapHost: 'imap.example.invalid',
      imapPort: 993,
      smtpHost: 'smtp.example.invalid',
      smtpPort: 465,
    },
    async () => mailError('reauth')
  ).send({
    to: [{ name: null, email: 'destino@example.invalid' }],
    cc: [],
    bcc: [],
    subject: 'Fwd: teste',
    text: 'ola',
    html: '<p>ola</p>',
    attachments,
    attachmentBytes: [],
    inline: [],
    inReplyTo: null,
  } as unknown as Parameters<ReturnType<typeof createImapDriver>['send']>[0]);

describe('anexo recusado pelo servidor de envio', () => {
  const sentRaws: string[] = [];
  beforeEach(() => {
    sentRaws.length = 0;
    fake.sendMail.mockReset();
    fake.append.mockReset().mockResolvedValue({ uid: 1 });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  // Servidor simulado: recusa qualquer email com um ficheiro destas extensões
  const refuse = (extension: RegExp) =>
    fake.sendMail.mockImplementation(async ({ raw }: { raw: string }) => {
      sentRaws.push(raw);
      const name = [...raw.matchAll(/filename="([^"]+)"/g)].find(m => extension.test(m[1]))?.[1];
      if (name) throw refusal(name);
    });

  it('email anexado recusado: segue em .zip, uma só vez, e os Enviados guardam o que saiu', async () => {
    refuse(/\.eml$/);
    await send([pdf, eml]);
    expect(sentRaws).toHaveLength(2);
    expect(sentRaws[0]).toContain('mensagem.eml');
    expect(sentRaws[1]).toContain('filename="mensagem.zip"');
    expect(sentRaws[1]).toContain('filename="apolice.pdf"');
    expect(fake.append).toHaveBeenCalledTimes(1);
    expect(fake.append.mock.calls[0][1]).toBe(sentRaws[1]);
  });

  it('assunto comprido no nome do email anexado: também segue em .zip', async () => {
    refuse(/\.eml$/);
    await send([{ ...eml, filename: `${'a'.repeat(150)}.eml` }]);
    expect(sentRaws).toHaveLength(2);
    expect(sentRaws[1]).toContain('.zip"');
  });

  it('servidor que aceita .eml: o anexo vai como sempre', async () => {
    refuse(/\.exe$/);
    await send([eml]);
    expect(sentRaws).toHaveLength(1);
    expect(sentRaws[0]).toContain('mensagem.eml');
  });

  it('outro tipo recusado: não contorna o servidor e diz qual o ficheiro a retirar', async () => {
    refuse(/\.exe$/);
    await expect(send([file('jogo.exe', 'application/octet-stream', 'x')])).rejects.toMatchObject({
      code: 'smtp_failed',
      message: expect.stringContaining('não aceita o anexo "jogo.exe"'),
    });
    expect(sentRaws).toHaveLength(1);
    expect(fake.append).not.toHaveBeenCalled();
  });

  it('programa recusado dentro (ou ao lado) do email anexado: não o esconde num .zip', async () => {
    fake.sendMail.mockRejectedValue(refusal('fatura.js'));
    await expect(send([eml])).rejects.toMatchObject({
      message: expect.stringContaining('"fatura.js"'),
    });
    expect(fake.sendMail).toHaveBeenCalledTimes(1);
    expect(fake.append).not.toHaveBeenCalled();
  });

  it('se o .zip também for recusado, pára e diz qual', async () => {
    refuse(/\.(eml|zip)$/);
    await expect(send([eml])).rejects.toMatchObject({
      message: expect.stringContaining('"mensagem.zip"'),
    });
    expect(sentRaws).toHaveLength(2);
  });

  it('o .zip traz o email original intacto', () => {
    const [zip] = zipAttachedEmails([eml], 'mensagem.eml')!;
    const content = bytesToLatin1(base64ToBytes(zip.base64));
    expect(content.startsWith('PK')).toBe(true);
    expect(content).toContain('mensagem.eml');
    expect(content).toContain('Subject: original\r\n\r\nola');
    expect(zipAttachedEmails([pdf], 'mensagem.eml')).toBeNull();
  });

  it('nomes repetidos não se sobrepõem, e reconhece emails anexados sem .eml no nome', () => {
    const own = file('mensagem.zip', 'application/zip', 'x');
    const names = zipAttachedEmails([eml, own, eml], 'mensagem.eml')!.map(a => a.filename);
    expect(names).toEqual(['mensagem (2).zip', 'mensagem.zip', 'mensagem (3).zip']);
    const noSuffix = file('Pedido', 'message/rfc822', 'x');
    expect(zipAttachedEmails([noSuffix], 'Pedido')![0].filename).toBe('Pedido.zip');
  });

  it('só reconhece a recusa por extensão', () => {
    expect(refusedAttachmentName(refusal('mensagem.eml'))).toBe('mensagem.eml');
    expect(refusedAttachmentName(new Error('550 User unknown'))).toBeNull();
    expect(refusedAttachmentName({ ...refusal('mensagem.eml'), responseCode: 451 })).toBeNull();
    expect(refusedAttachmentName(null)).toBeNull();
  });
});
