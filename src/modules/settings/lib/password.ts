export const MIN_PASSWORD = 8;

/** O que falta para poder mudar a palavra-passe, ou null se está pronta. */
export const passwordProblem = (current: string, next: string, repeat: string): string | null => {
  if (next.length < MIN_PASSWORD)
    return `A nova palavra-passe deve ter pelo menos ${MIN_PASSWORD} caracteres.`;
  if (next !== repeat) return 'As duas palavras-passe novas não são iguais.';
  if (next === current) return 'A nova palavra-passe tem de ser diferente da atual.';
  return null;
};
