import { describe, expect, it } from 'vitest';
import { pickMailNotices, type MailNoticeRow } from '../desktopMailNotices';

const row = (id: string, at: string, extra: Partial<MailNoticeRow> = {}): MailNoticeRow => ({
  id,
  kind: 'mail',
  title: 'Ana Silva',
  body: 'Proposta',
  created_at: at,
  ...extra,
});

describe('avisos de email na app de Windows', () => {
  const since = '2026-12-21T10:00:00Z';

  it('mostra remetente e assunto, do mais antigo para o mais recente', () => {
    const out = pickMailNotices(
      [
        row('b', '2026-12-21T10:02:00Z', { title: 'Bruno', body: 'Fatura' }),
        row('a', '2026-12-21T10:01:00Z'),
      ],
      new Set(),
      since
    );
    expect(out).toEqual([
      { id: 'a', title: 'Ana Silva', body: 'Proposta' },
      { id: 'b', title: 'Bruno', body: 'Fatura' },
    ]);
  });

  it('ignora avisos já mostrados, antigos ou que não são de email', () => {
    const out = pickMailNotices(
      [
        row('velho', '2026-12-21T09:59:00Z'),
        row('visto', '2026-12-21T10:01:00Z'),
        row('feed', '2026-12-21T10:01:00Z', { kind: 'feed_comment' }),
      ],
      new Set(['visto']),
      since
    );
    expect(out).toEqual([]);
  });

  it('sem título nem assunto usa textos por defeito', () => {
    const [notice] = pickMailNotices(
      [row('x', '2026-12-21T10:03:00Z', { title: ' ', body: null })],
      new Set(),
      since
    );
    expect(notice).toEqual({ id: 'x', title: 'Email novo', body: '' });
  });
});
