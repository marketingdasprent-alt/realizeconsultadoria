// Avisos de email novo na app de Windows: o servidor já cria um aviso por email (título = quem
// enviou, texto = assunto; com mais de 3 de uma vez, um só com o número), o mesmo que vai para o
// telemóvel. Aqui decide-se quais mostrar, sem repetir.

export interface MailNoticeRow {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  created_at: string;
}

export interface DesktopNotice {
  id: string;
  title: string;
  body: string;
}

/** Ponte da app de Windows (preload) para mostrar o aviso do Windows; versões antigas não a têm. */
export interface DesktopNoticeBridge {
  notify?: (notice: { title: string; body: string }) => void;
  /** Devolve a função que deixa de ouvir. */
  onNoticeClick?: (handler: () => void) => () => void;
}

/**
 * Os avisos de email ainda não mostrados, do mais antigo para o mais recente. `since` corta os
 * que já existiam antes de a app abrir (esses não avisam outra vez).
 */
export const pickMailNotices = (
  rows: MailNoticeRow[],
  shown: ReadonlySet<string>,
  since: string
): DesktopNotice[] =>
  rows
    .filter(row => row.kind === 'mail' && !shown.has(row.id) && row.created_at > since)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(row => ({
      id: row.id,
      title: row.title.trim() || 'Email novo',
      body: (row.body ?? '').trim(),
    }));
