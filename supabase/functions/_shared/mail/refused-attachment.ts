// Anexos que o servidor de envio não deixa sair. Vários alojamentos (cPanel) recusam o email
// inteiro quando leva outro email anexado: "550 Attached file 'mensagem.eml' has disallowed
// extension". Nesse caso o email anexado segue dentro de um .zip, com o conteúdo intacto.
// Só para emails anexados: programas e scripts recusados continuam recusados.

import { base64ToBytes, bytesToBase64, safeFilename } from './mime.ts';
import type { OutgoingAttachment } from './types.ts';
import { buildZip } from './zip.ts';

const REFUSED_FILE = /attached file\s+'(.+)'\s+has disallowed extension/i;

/** Nome do anexo que o servidor recusou pela extensão; null se a recusa foi por outro motivo. */
export const refusedAttachmentName = (error: unknown): string | null => {
  const e = (error ?? {}) as { response?: unknown; message?: unknown; responseCode?: unknown };
  // Só uma recusa definitiva (5xx) garante que nada foi aceite
  if (typeof e.responseCode !== 'number' || e.responseCode < 500) return null;
  const name = REFUSED_FILE.exec(String(e.response ?? e.message ?? ''))?.[1];
  return name ? name.replace(/\s+/g, ' ').slice(0, 120) : null;
};

const EML = /\.eml$/i;

const isEmail = (attachment: OutgoingAttachment) =>
  EML.test(attachment.filename.trim()) || /^message\/rfc822\b/i.test(attachment.mime);

/**
 * Os emails anexados dentro de um .zip cada. null se o ficheiro recusado não é um email anexado:
 * pode ser um programa, solto ou dentro do email, e o .zip escondia-o da verificação do servidor.
 */
export const zipAttachedEmails = (
  attachments: OutgoingAttachment[],
  refusedName: string
): OutgoingAttachment[] | null => {
  const emails = attachments.filter(isEmail);
  const refusedIsEmail =
    EML.test(refusedName) || emails.some(email => safeFilename(email.filename) === refusedName);
  if (!emails.length || !refusedIsEmail) return null;

  const used = new Set(
    attachments.filter(a => !isEmail(a)).map(a => a.filename.trim().toLowerCase())
  );
  const freeName = (base: string) => {
    let name = `${base}.zip`;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n}).zip`;
    used.add(name.toLowerCase());
    return name;
  };
  return attachments.map(attachment => {
    if (!isEmail(attachment)) return attachment;
    const base = attachment.filename.trim().replace(EML, '') || 'mensagem';
    const content = base64ToBytes(attachment.base64);
    return {
      filename: freeName(base),
      mime: 'application/zip',
      base64: bytesToBase64(buildZip([{ name: `${base}.eml`, content }])),
    };
  });
};
