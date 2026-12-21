import { describe, expect, it } from 'vitest';
import { parseMailto } from '../mailto';

describe('parseMailto', () => {
  it('não é mailto: null', () => {
    expect(parseMailto(null)).toBeNull();
    expect(parseMailto('')).toBeNull();
    expect(parseMailto('https://exemplo.pt')).toBeNull();
    expect(parseMailto('javascript:alert(1)')).toBeNull();
  });

  it('só o endereço', () => {
    expect(parseMailto('mailto:ana@exemplo.pt')).toEqual({ to: 'ana@exemplo.pt' });
    expect(parseMailto('MAILTO:ana@exemplo.pt')).toEqual({ to: 'ana@exemplo.pt' });
  });

  it('vários endereços, cc, bcc, assunto e texto com acentos e linhas', () => {
    expect(
      parseMailto(
        'mailto:ana@exemplo.pt,rui@exemplo.pt?cc=geral%40exemplo.pt&bcc=x@y.pt&subject=Or%C3%A7amento%20de%20dezembro&body=Ol%C3%A1%2C%0D%0Aobrigado.'
      )
    ).toEqual({
      to: 'ana@exemplo.pt, rui@exemplo.pt',
      cc: 'geral@exemplo.pt',
      bcc: 'x@y.pt',
      subject: 'Orçamento de dezembro',
      body: 'Olá,\nobrigado.',
    });
  });

  it('"to" no endereço e nos parâmetros junta-se sem repetidos', () => {
    expect(parseMailto('mailto:ana@exemplo.pt?to=rui@exemplo.pt&to=ANA@exemplo.pt')).toEqual({
      to: 'ana@exemplo.pt, rui@exemplo.pt',
    });
  });

  it('sem destinatário: só o assunto', () => {
    expect(parseMailto('mailto:?subject=Teste')).toEqual({ subject: 'Teste' });
  });

  it('o "+" fica como está e parâmetros desconhecidos ignoram-se', () => {
    expect(parseMailto('mailto:joao+faturas@exemplo.pt?subject=A+B&x-anexo=c:/segredo')).toEqual({
      to: 'joao+faturas@exemplo.pt',
      subject: 'A+B',
    });
  });

  it('codificação partida não rebenta', () => {
    expect(parseMailto('mailto:ana@exemplo.pt?subject=100%')).toEqual({
      to: 'ana@exemplo.pt',
      subject: '100%',
    });
  });

  it('textos enormes são cortados', () => {
    const result = parseMailto(
      `mailto:a@b.pt?subject=${'x'.repeat(900)}&body=${'y'.repeat(30000)}`
    );
    expect(result?.subject).toHaveLength(500);
    expect(result?.body).toHaveLength(20000);
  });
});
