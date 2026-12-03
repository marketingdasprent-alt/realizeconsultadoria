export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Erro inesperado.';

export const people = (count: number) => `${count} ${count === 1 ? 'pessoa' : 'pessoas'}`;

export const functionsLabel = (count: number) => `${count} ${count === 1 ? 'função' : 'funções'}`;
