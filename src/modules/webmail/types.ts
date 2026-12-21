// Tipos do Webmail (briefing §9). As mensagens vêm das edge functions (mail-api), que
// falam com o Gmail, o Microsoft Graph ou o servidor IMAP; nada é guardado na BD.
import type { MailProviderKey } from './lib/providers';

/** 'unread' = os por ler da Entrada (um filtro, como 'starred'). */
export type MailFolder =
  | 'inbox'
  | 'unread'
  | 'starred'
  | 'sent'
  | 'drafts'
  | 'archive'
  | 'spam'
  | 'trash';
/** Pasta criada pela pessoa no Outlook/Gmail/servidor (fora das fixas do Webmail). */
/** Regra de uma caixa: o que for de X / tiver a palavra Y vai para a pasta Z. */
export interface MailRule {
  id: string;
  accountId: string;
  name: string;
  fromContains: string | null;
  keyword: string | null;
  /** Pasta de destino (opcional se a regra só põe marcadores). */
  folderId: string | null;
  folderName: string | null;
  /** Marcadores que a regra põe. */
  labelIds: string[];
  markRead: boolean;
  isActive: boolean;
  /** Porque é que a última aplicação falhou (ex.: a pasta foi apagada). */
  lastError: string | null;
}

export const LABEL_COLORS = [
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'gray',
] as const;
export type LabelColor = (typeof LABEL_COLORS)[number];

/** O que acontece quando o marcador é posto num email. */
export interface LabelAutomation {
  folderId: string | null;
  folderName: string | null;
  markRead: boolean;
  /** Marcadores que saem do email quando este entra. */
  removeLabelIds: string[];
}

/** Marcador colorido de uma caixa; partilhado por quem tem acesso a ela. */
export interface MailLabel {
  id: string;
  accountId: string;
  name: string;
  color: LabelColor;
  onApply: LabelAutomation;
}

/** Filtro da lista por um marcador (os marcadores são de cada caixa). */
export interface LabelFilter {
  accountId: string;
  labelId: string;
}

/** Uma pasta criada pela pessoa, como se abre na lista. */
export interface CustomFolderRef {
  accountId: string;
  id: string;
  name: string;
}

export interface MailCustomFolder {
  accountId: string;
  id: string;
  name: string;
  /** Pasta-mãe (também da pessoa); null = no topo. */
  parentId: string | null;
  /** Por ler, quando o fornecedor o diz; null = sem número. */
  unread: number | null;
}

export type MailAccountColor = 'violet' | 'sky' | 'emerald' | 'amber' | 'rose' | 'slate';

/** Uma assinatura (HTML já limpo) com nome, como no Outlook. */
export interface MailSignature {
  id: string;
  name: string;
  html: string;
  isDefault: boolean;
}

export interface MailAccount {
  id: string;
  provider: MailProviderKey;
  authMethod: 'oauth-google' | 'oauth-microsoft' | 'imap';
  email: string;
  displayName: string | null;
  /** Nome que a própria pessoa deu à caixa na barra lateral (null = o endereço). */
  label: string | null;
  /** Assinaturas desta pessoa nesta caixa (a predefinida é usada ao escrever). */
  signatures: MailSignature[];
  status: 'active' | 'error' | 'reauth';
  lastError: string | null;
  lastSyncAt: string | null;
  isDefault: boolean;
  color: MailAccountColor;
  /** Partilhada pelo admin (email departamental dos Acessos): só o admin a gere. */
  shared: boolean;
  /** Avisar (notificação) dos emails novos desta caixa; nas partilhadas é de cada pessoa. */
  notify: boolean;
}

export interface MailAddress {
  name: string | null;
  email: string;
}

export interface MailSummary {
  id: string;
  accountId: string;
  threadId: string | null;
  from: MailAddress | null;
  to: MailAddress[];
  subject: string;
  snippet: string;
  date: string;
  unread: boolean;
  starred: boolean;
  hasAttachments: boolean;
  /** Chave do email para os marcadores (Message-ID); ausente nos exemplos. */
  messageKey?: string | null;
  /** Marcadores do email (ids). */
  labelIds?: string[];
  /** Já foi reencaminhado pelo Webmail. */
  forwarded?: boolean;
  /** Pasta onde o email está (só na pesquisa em todas as pastas). */
  folderName?: string | null;
}

export interface MailAttachmentInfo {
  id: string;
  filename: string;
  mime: string;
  size: number;
}

export interface MailMessage extends MailSummary {
  cc: MailAddress[];
  replyTo: MailAddress[];
  html: string | null;
  text: string | null;
  attachments: MailAttachmentInfo[];
}

export interface OutgoingAttachment {
  filename: string;
  mime: string;
  base64: string;
}

export interface ComposeInput {
  accountId: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  /** Texto escrito pelo utilizador (com a citação, se for resposta). */
  text: string;
  /** Assinatura em HTML a juntar ao enviar (antes da citação). */
  signatureHtml?: string | null;
  /** Reencaminhar: o email original em HTML (com cabeçalho), no lugar da citação em texto. */
  quotedHtml?: string | null;
  inReplyTo?: string;
  attachments: OutgoingAttachment[];
  /** Rascunho guardado deste email (apaga-se depois de enviado). */
  draft?: { id: string; accountId: string };
  /** Reencaminhar: o email original (fica com a marca "reencaminhado"). */
  forwardOf?: { messageId: string; messageKey: string | null };
  /** Anexos de outro email que o servidor junta ao enviar (sem passarem pelo browser). */
  remoteAttachments?: RemoteAttachments;
}

/** Anexos que ficam na caixa de origem e o servidor junta ao enviar (reencaminhar). */
export interface RemoteAttachments {
  accountId: string;
  messageId: string;
  items: MailAttachmentInfo[];
}

/** Rascunho inicial do compositor (responder, reencaminhar, novo). */
export interface ComposeDraft {
  accountId?: string;
  to?: string;
  cc?: string;
  subject?: string;
  body?: string;
  bcc?: string;
  inReplyTo?: string;
  /** Rascunho devolvido por um envio falhado: já tem a assinatura. */
  restored?: boolean;
  /** Aberto da pasta Rascunhos: continua esse rascunho (e volta a juntar os anexos). */
  saved?: {
    messageId: string;
    accountId: string;
    attachments: MailAttachmentInfo[];
    /** Assinatura escolhida quando foi guardado (mail_draft_meta). */
    signature?: string;
  };
  /** Email novo já com anexos de outra mensagem ("Novo email com anexo"). */
  attach?: {
    messageId: string;
    accountId: string;
    attachments: MailAttachmentInfo[];
  };
  /** Responder: a citação do email original em HTML (vai no lugar dos "> " do texto). */
  replyHtml?: string;
  /**
   * Mensagem que já estava a ser escrita (saiu do Email e voltou): reabre exatamente como
   * estava, com a citação, a assinatura escolhida, os anexos e o rascunho já guardado.
   */
  resume?: {
    quote: string;
    /** A citação tal como abriu (se mudou, envia-se o texto editado e não o HTML original). */
    originalQuote?: string;
    signature: string;
    showCc: boolean;
    files: File[];
    /** Anexos do email original (reencaminhar), ainda na caixa de origem. */
    remote?: RemoteAttachments | null;
    saved: { id: string; accountId: string } | null;
  };
  /** Reencaminhar: o HTML original e os anexos a voltar a anexar. */
  forward?: {
    messageId: string;
    messageKey?: string | null;
    accountId: string;
    html: string;
    attachments: MailAttachmentInfo[];
  };
}

export interface ImapConnectInput {
  provider: MailProviderKey;
  email: string;
  password: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  displayName?: string;
}
