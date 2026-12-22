import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  attachmentsHtml,
  openTicketHtml,
  splitFileNote,
  ticketUrl,
} from '../../../supabase/functions/_shared/ticket-links';

// Emails de aviso do suporte: os anexos e o ticket passam a abrir no Realize (antes o anexo era
// só o nome, sem clique).
describe('ligações dos emails do suporte', () => {
  it('o ticket abre no painel do suporte', () => {
    expect(ticketUrl('abc-123')).toBe(
      'https://admin.realizeconsultadoria.pt/admin/suporte?t=abc-123'
    );
  });

  it('separa o texto dos anexos', () => {
    expect(splitFileNote('Segue o mapa\n\n📎 MapHistoricoViatura.rdl BI-22-CR.pdf')).toEqual({
      text: 'Segue o mapa',
      files: ['MapHistoricoViatura.rdl BI-22-CR.pdf'],
    });
    expect(splitFileNote('📎 a.pdf, b.pdf')).toEqual({ text: '', files: ['a.pdf', 'b.pdf'] });
  });

  it('uma resposta sem anexos fica igual', () => {
    expect(splitFileNote('Obrigado 📎 pelo envio\nAté já')).toEqual({
      text: 'Obrigado 📎 pelo envio\nAté já',
      files: [],
    });
    expect(splitFileNote('Só texto')).toEqual({ text: 'Só texto', files: [] });
  });

  it('cada anexo é uma ligação para o ticket, com o nome escapado', () => {
    const html = attachmentsHtml('t1', ['a<b>.pdf', 'recibo.pdf']);
    expect(
      html.match(/<a href="https:\/\/admin\.realizeconsultadoria\.pt\/admin\/suporte\?t=t1"/g)
    ).toHaveLength(2);
    expect(html).toContain('a&lt;b&gt;.pdf');
    expect(html).not.toContain('<b>');
    expect(attachmentsHtml('t1', [])).toBe('');
  });

  it('botão para abrir o ticket', () => {
    expect(openTicketHtml('t1')).toContain(
      'href="https://admin.realizeconsultadoria.pt/admin/suporte?t=t1"'
    );
    expect(openTicketHtml('t1')).toContain('Abrir o ticket no Realize');
  });

  it('os dois emails do suporte levam o botão e a resposta leva os anexos', () => {
    const reply = readFileSync(
      'supabase/functions/send-ticket-reply-notification/index.ts',
      'utf-8'
    );
    const created = readFileSync('supabase/functions/send-ticket-notification/index.ts', 'utf-8');
    expect(reply).toContain('attachmentsHtml(ticket.id, files)');
    expect(reply).toContain('openTicketHtml(ticket.id)');
    expect(created).toContain('openTicketHtml(own.ticket.id)');
    expect(reply + created).not.toContain('Aceda à plataforma');
  });
});
