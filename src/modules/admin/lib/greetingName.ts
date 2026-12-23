/** "Thiago Sousa" → "Thiago". */
const firstWord = (name: unknown) =>
  typeof name === 'string' ? (name.trim().split(/\s+/)[0] ?? '') : '';

/** "thiago.sousa@…" → "Thiago". */
const fromEmail = (email: string | undefined) => {
  const part = email?.split('@')[0]?.split(/[._-]/)[0] ?? '';
  return part ? part.charAt(0).toUpperCase() + part.slice(1) : '';
};

/**
 * Primeiro nome de quem entrou, para a saudação do painel: o da ficha de colaborador (o admin
 * abre dentro do Workspace), depois o nome da conta; o email só nas contas só de admin sem nome.
 */
export const greetingName = (
  employeeName: string | undefined,
  accountName: unknown,
  email: string | undefined
) => firstWord(employeeName) || firstWord(accountName) || fromEmail(email);
