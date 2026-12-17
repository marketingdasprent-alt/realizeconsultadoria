import type { MailError } from '../services/mailService';

// Códigos de "o servidor de email não atendeu" (nome não encontrado, sem resposta, ligação
// recusada ou cortada). Nestes casos o Realize volta a tentar sozinho.
const CONNECTION_CODES =
  /\b(ENOTFOUND|EAI_AGAIN|CONNECT_TIMEOUT|ETIMEDOUT|ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH)\b|Failed to establish connection/i;

/** A falha é do servidor de email não responder (e não de dados errados ou autorização). */
export const isConnectionFailure = (error: MailError | null | undefined) =>
  !!error && error.code !== 'reauth' && CONNECTION_CODES.test(error.message ?? '');

/** Servidor da mensagem, ex. "cpanel156.dnscpanel.com" em "Não foi possível ligar a …". */
const hostOf = (message: string) => message.match(/ligar a ([a-z0-9.-]+\.[a-z]{2,})/i)?.[1] ?? null;

/** Texto do aviso para uma caixa cujo servidor não respondeu. */
export const connectionErrorText = (error: MailError) => {
  const host = hostOf(error.message ?? '');
  // Os servidores *.dnscpanel.com são os do alojamento da Domínios.
  const who = host?.toLowerCase().endsWith('.dnscpanel.com')
    ? 'O servidor de email da Domínios'
    : 'O servidor de email desta caixa';
  return `${who} não respondeu. A tentar outra vez…`;
};
