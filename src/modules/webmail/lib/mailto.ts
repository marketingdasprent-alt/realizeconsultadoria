// Ligações "mailto:" (ex.: vindas do Windows, com o Realize Mail como app de email): os campos de
// uma mensagem nova. Só para, cc, bcc, assunto e texto; o resto ignora-se.
import type { ComposeDraft } from '../types';

const LIMITS = { address: 2000, subject: 500, body: 20000 } as const;

const decode = (value: string) => {
  try {
    return decodeURIComponent(value.replace(/\+/g, '%2B'));
  } catch {
    return value;
  }
};

/** Junta listas de endereços ("a@x.pt, b@y.pt"), sem vazios nem repetidos. */
const addresses = (...parts: (string | undefined)[]) => {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of parts) {
    for (const raw of (part ?? '').split(/[,;]/)) {
      const address = raw.trim();
      if (address && !seen.has(address.toLowerCase())) {
        seen.add(address.toLowerCase());
        list.push(address);
      }
    }
  }
  return list.join(', ').slice(0, LIMITS.address) || undefined;
};

export type MailtoFields = Pick<ComposeDraft, 'to' | 'cc' | 'bcc' | 'subject' | 'body'>;

/** Os campos de "mailto:…", ou null se não for uma ligação mailto. */
export const parseMailto = (link: string | null | undefined): MailtoFields | null => {
  const value = (link ?? '').trim();
  if (!/^mailto:/i.test(value)) return null;
  const rest = value.slice('mailto:'.length);
  const at = rest.indexOf('?');
  const path = decode(at === -1 ? rest : rest.slice(0, at));
  const query: Record<string, string> = {};
  for (const pair of (at === -1 ? '' : rest.slice(at + 1)).split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const key = decode(eq === -1 ? pair : pair.slice(0, eq)).toLowerCase();
    const val = decode(eq === -1 ? '' : pair.slice(eq + 1));
    // O primeiro de cada um vale (repetidos ignoram-se), menos os endereços, que se juntam.
    if (key === 'to' || key === 'cc' || key === 'bcc')
      query[key] = query[key] ? `${query[key]},${val}` : val;
    else if (!(key in query)) query[key] = val;
  }
  const fields: MailtoFields = {
    to: addresses(path, query.to),
    cc: addresses(query.cc),
    bcc: addresses(query.bcc),
    subject: query.subject?.slice(0, LIMITS.subject) || undefined,
    body: query.body?.replace(/\r\n/g, '\n').slice(0, LIMITS.body) || undefined,
  };
  return Object.fromEntries(
    Object.entries(fields).filter(([, field]) => field !== undefined)
  ) as MailtoFields;
};
