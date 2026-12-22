// Ligações dos emails de aviso do suporte. O ticket e os anexos abrem no painel do Realize, com
// sessão: o email não leva os ficheiros nem ligações diretas a eles (são documentos das pessoas e
// o email pode ser reencaminhado). Sem dependências do Deno, para se testar no Vitest.
import { escapeHtml } from './guard.ts';

/** Página do suporte no painel (um colaborador do suporte vai parar aos Tickets, no mesmo ticket). */
export const SUPPORT_DESK_URL = 'https://admin.realizeconsultadoria.pt/admin/suporte';

export const ticketUrl = (ticketId: string): string =>
  `${SUPPORT_DESK_URL}?t=${encodeURIComponent(ticketId)}`;

/** A nota "📎 a.pdf, b.pdf" que o Realize junta no fim de uma resposta com anexos. */
const FILE_NOTE = /(?:^|\n)[ \t]*📎[ \t]*([^\n]*)\s*$/u;

/** Separa o texto da resposta e os nomes dos anexos (os anexos vão no email como ligações). */
export const splitFileNote = (message: string): { text: string; files: string[] } => {
  const match = message.match(FILE_NOTE);
  if (!match || match.index === undefined) return { text: message, files: [] };
  const files = match[1]
    .split(', ')
    .map(name => name.trim())
    .filter(Boolean);
  if (!files.length) return { text: message, files: [] };
  return { text: message.slice(0, match.index).trimEnd(), files };
};

/** Os anexos, cada um a abrir o ticket no Realize (lá o ficheiro abre com um clique). */
export const attachmentsHtml = (ticketId: string, files: string[]): string => {
  if (!files.length) return '';
  const href = escapeHtml(ticketUrl(ticketId));
  const links = files
    .map(
      name =>
        `<a href="${href}" style="display: inline-block; margin: 8px 8px 0 0; padding: 8px 12px; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 8px; color: #1a1a2e; text-decoration: none; font-size: 14px;">📎 ${escapeHtml(name)}</a>`
    )
    .join('');
  return `<div style="margin-top: 16px;"><p style="margin: 0; color: #666; font-size: 13px;"><strong>Anexos</strong> (abrem no Realize)</p>${links}</div>`;
};

/** Botão para abrir o ticket no Realize. */
export const openTicketHtml = (ticketId: string): string =>
  `<a href="${escapeHtml(ticketUrl(ticketId))}" style="display: inline-block; background: #1a1a2e; color: #d4af37; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px;">Abrir o ticket no Realize</a>`;
