import { describe, expect, it } from 'vitest';
import { connectionErrorText, isConnectionFailure } from '../connectionError';

const err = (message: string, code = 'provider_error') => ({ code, message });

describe('servidor de email que não respondeu', () => {
  it('reconhece nome não encontrado, tempo esgotado e ligação recusada', () => {
    expect(
      isConnectionFailure(err('Não foi possível ligar a cpanel156.dnscpanel.com (ENOTFOUND).'))
    ).toBe(true);
    expect(isConnectionFailure(err('Não foi possível ligar a mail.x.pt (CONNECT_TIMEOUT).'))).toBe(
      true
    );
    expect(
      isConnectionFailure(err('sem ligação: Failed to establish connection in required time'))
    ).toBe(true);
    expect(isConnectionFailure(err('Credenciais inválidas.'))).toBe(false);
    expect(isConnectionFailure(err('(ETIMEDOUT)', 'reauth'))).toBe(false);
    expect(isConnectionFailure(null)).toBe(false);
  });

  it('diz que é a Domínios quando o servidor é dnscpanel.com', () => {
    expect(
      connectionErrorText(err('Não foi possível ligar a cpanel156.dnscpanel.com (ENOTFOUND).'))
    ).toBe('O servidor de email da Domínios não respondeu. A tentar outra vez…');
    expect(connectionErrorText(err('Não foi possível ligar a mail.exemplo.pt (ETIMEDOUT).'))).toBe(
      'O servidor de email desta caixa não respondeu. A tentar outra vez…'
    );
  });
});
