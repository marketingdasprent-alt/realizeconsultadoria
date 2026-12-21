// Formatação do Webmail: nomes, datas, respostas, assinaturas e o HTML seguro do leitor.
import { format, isSameYear, isToday } from 'date-fns';
import { pt } from 'date-fns/locale';
import {
  cleanPlainText,
  forwardedHtml,
  forwardedText,
  repliedHtml,
  stripQuoteMarkers,
} from './forward';
import type { ComposeDraft, MailAddress, MailFolder, MailMessage, MailSummary } from '../types';

export const FOLDERS: { key: MailFolder; label: string }[] = [
  { key: 'inbox', label: 'Entrada' },
  { key: 'unread', label: 'Não lidos' },
  { key: 'starred', label: 'Com estrela' },
  { key: 'sent', label: 'Enviados' },
  { key: 'drafts', label: 'Rascunhos' },
  { key: 'archive', label: 'Arquivo' },
  { key: 'spam', label: 'Spam' },
  { key: 'trash', label: 'Lixo' },
];

export const ACCOUNT_DOTS: Record<string, string> = {
  violet: 'bg-violet-500',
  sky: 'bg-sky-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  slate: 'bg-slate-500',
};

/** Pastas próprias de cada caixa, pela ordem da barra lateral (como no Outlook). "Não lidos" e
 * "Com estrela" são vistas: ficam em "Todas as caixas" (ou na caixa, quando só há uma). */
export const ACCOUNT_FOLDERS: readonly MailFolder[] = [
  'inbox',
  'drafts',
  'sent',
  'archive',
  'spam',
  'trash',
];
export const VIEW_FOLDERS: readonly MailFolder[] = ['unread', 'starred'];

/** Como se chama a caixa para quem a vê: o nome que lhe deu, ou o endereço. */
export const accountName = (account: { label?: string | null; email: string }): string =>
  account.label?.trim() || account.email;

/** Linha da barra lateral (caixas e pastas). */
export const SIDEBAR_ROW =
  'flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-left text-[13.5px] font-semibold transition-colors';
/** Pasta dentro do grupo de uma caixa: um pouco mais baixa, recuada debaixo do nome da caixa. */
export const SIDEBAR_TREE_ROW =
  'flex w-full items-center gap-2.5 rounded-2xl py-2 pr-3 text-left text-[13.5px] font-medium transition-colors lg:py-1.5';
/** Recuo das pastas debaixo do nome da caixa e de cada nível de subpasta (px). */
export const TREE_INDENT = 32;
export const TREE_STEP = 14;

/** Chave única de um email (os ids só são únicos dentro da caixa). */
export const mailKey = (mail: Pick<MailSummary, 'accountId' | 'id'>) =>
  `${mail.accountId}:${mail.id}`;

export const nameOf = (address: MailAddress | null) =>
  address ? address.name?.trim() || address.email : '(sem remetente)';

export const formatAddress = (address: MailAddress) =>
  address.name ? `${address.name} <${address.email}>` : address.email;

export const formatAddressList = (list: MailAddress[]) => list.map(formatAddress).join(', ');

/** Hoje: 14:05 · este ano: 3 out · antes: 03/10/25. */
export const formatMailDate = (iso: string, now = new Date()) => {
  const date = new Date(iso);
  if (isToday(date)) return format(date, 'HH:mm');
  if (isSameYear(date, now)) return format(date, 'd MMM', { locale: pt });
  return format(date, 'dd/MM/yy');
};

/** Endereços escritos à mão ("a@b.pt; Ana <c@d.pt>") → só os emails válidos. */
export const parseRecipients = (value: string) =>
  value
    .split(/[,;\n]/)
    .map(part => part.match(/<([^>]+)>/)?.[1] ?? part)
    // Copiado entre aspas ('a@b.pt'): o servidor SMTP recusa o endereço com as aspas
    .map(part => part.trim().replace(/^['"`‘’“”]+|['"`‘’“”]+$/g, ''))
    .filter(part => /^[^\s@'"]+@[^\s@'"]+\.[^\s@'"]+$/.test(part));

// Prefixos que já lá estão (também os do Outlook em português e outras línguas): saem antes de
// pôr o nosso, senão ficava "Re: RES: …" ou "Fwd: FW: Enc: …".
const REPLY_PREFIXES = /^(?:(?:re|res|aw|sv)(?:\[\d+\])?\s*:\s*)+/i;
const FORWARD_PREFIXES = /^(?:(?:fwd?|enc|tr|wg|rv)(?:\[\d+\])?\s*:\s*)+/i;

const prefixed = (prefix: 'Re' | 'Fwd', subject: string) => {
  const clean = subject.trim().replace(prefix === 'Re' ? REPLY_PREFIXES : FORWARD_PREFIXES, '');
  return `${prefix}: ${clean}`;
};

const quote = (message: MailMessage) => {
  const when = format(new Date(message.date), "d 'de' MMMM 'de' yyyy, HH:mm", { locale: pt });
  // Os "> " do email original (texto simples citado pelo programa de quem respondeu) saem
  const body = cleanPlainText(stripQuoteMarkers(message.text ?? htmlToText(message.html ?? '')));
  // Sem "> " no início das linhas: na caixa de escrever lê-se como texto normal (com a barra
  // ao lado), e o email sai com a citação em HTML (repliedHtml).
  return `\n\nEm ${when}, ${nameOf(message.from)} escreveu:\n${body}`;
};

/** Rascunho para responder (a todos) ou reencaminhar. */
export const draftFrom = (
  message: MailMessage,
  mode: 'reply' | 'replyAll' | 'forward',
  myEmail: string
): ComposeDraft => {
  if (mode === 'forward')
    return {
      accountId: message.accountId,
      subject: prefixed('Fwd', message.subject),
      body: forwardedText(message, cleanPlainText(message.text ?? htmlToText(message.html ?? ''))),
      forward: {
        messageId: message.id,
        messageKey: message.messageKey ?? null,
        accountId: message.accountId,
        html: forwardedHtml(message),
        attachments: message.attachments,
      },
    };
  const isMe = (address: MailAddress) => address.email.toLowerCase() === myEmail.toLowerCase();
  // Responder a um email que eu enviei (Enviados): vai para quem o recebeu, não para mim.
  const fromMe = !!message.from && isMe(message.from) && !message.replyTo.length;
  const replyTo = fromMe
    ? message.to.filter(a => !isMe(a))
    : message.replyTo.length
      ? message.replyTo
      : message.from
        ? [message.from]
        : [];
  const others = mode === 'replyAll' ? (fromMe ? message.cc : [...message.to, ...message.cc]) : [];
  // Sem repetidos (maiúsculas não contam) e sem o meu endereço
  const seen = new Set(replyTo.map(a => a.email.toLowerCase()));
  const cc = others.filter(a => {
    const key = a.email.toLowerCase();
    if (isMe(a) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    accountId: message.accountId,
    to: formatAddressList(replyTo),
    cc: formatAddressList(cc),
    subject: prefixed('Re', message.subject),
    body: quote(message),
    replyHtml: repliedHtml(message),
    inReplyTo: message.id,
  };
};

/** Corpo com a assinatura antes da citação (como no Gmail). */
export const withSignature = (body: string, signature: string | null) =>
  signature?.trim() ? `\n\n--\n${signature.trim()}${body}` : body;

export const htmlToText = (html: string) =>
  html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n');

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Texto do compositor → HTML simples (parágrafos e citações). */
/**
 * Letra dos emails escritos no Realize: a mesma das assinaturas (Open Sans); onde não houver,
 * Arial. O texto, a assinatura e a pré-visualização usam todos esta.
 */
export const MAIL_FONT = "'Open Sans',Arial,Helvetica,sans-serif";

// Endereços no texto já escapado (https://…, www.…); a pontuação no fim fica fora da ligação.
// O texto já vem escapado: "&amp;" faz parte do endereço, mas "&quot;", "&gt;", "&lt;" e "&#39;"
// (aspas e <…> à volta dele) não — senão a ligação ficava com 'https://x.pt"'.
const URL_IN_TEXT = /\b((?:https?:\/\/|www\.)(?:[^\s<&]|&amp;)*(?:[^\s<&.,;:!?)\]'"]|&amp;))/g;

/** Endereços passam a ligações clicáveis no email enviado. */
export const linkifyHtml = (escaped: string) =>
  escaped.replace(URL_IN_TEXT, url => {
    const href = url.startsWith('www.') ? `https://${url}` : url;
    return `<a href="${href}" target="_blank" style="color:#2563eb;text-decoration:underline">${url}</a>`;
  });

export const textToHtml = (text: string) =>
  `<div style="font-family:${MAIL_FONT};font-size:14px;line-height:1.5">${linkifyHtml(
    escapeHtml(text)
  )
    .split('\n')
    .map(line =>
      line.startsWith('&gt; ') ? `<span style="color:#64748b">${line}</span>` : line || '&nbsp;'
    )
    .join('<br>')}</div>`;

/**
 * Documento para o iframe do leitor: sem scripts (o iframe é "sandbox" sem allow-scripts),
 * ligações abrem num separador novo e o texto simples aparece com quebras de linha.
 */
// O estilo do fim ganha ao do email: muitos trazem html,body{height:100%}, que prendia a altura
// medida ao tamanho inicial do quadro e cortava o texto (ex.: email da eSIM da Vodafone).
export const readerDocument = (message: Pick<MailMessage, 'html' | 'text'>) => {
  const body = message.html
    ? message.html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        // Emails que trazem <body contenteditable> (ex.: EDP) deixavam o texto editável no leitor,
        // e num texto editável o navegador não abre as ligações.
        .replace(/\scontenteditable(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/gi, '')
    : `<pre>${escapeHtml(message.text ?? '')}</pre>`;
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank">
<style>html,body{overflow-y:hidden}body{margin:0;padding:4px 2px;overflow-x:auto;font-family:'Plus Jakarta Sans',Arial,sans-serif;font-size:14px;line-height:1.55;color:#1e1b2e;word-wrap:break-word}
img{max-width:100%;height:auto}pre{white-space:pre-wrap;font-family:inherit}a{color:#6d28d9}
blockquote{margin:0 0 0 8px;padding-left:10px;border-left:3px solid #e2e8f0;color:#64748b}</style>
</head><body>${body}<style>html,body{height:auto!important;min-height:0!important;max-height:none!important}</style></body></html>`;
};
