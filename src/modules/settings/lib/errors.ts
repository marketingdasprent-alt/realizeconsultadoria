/** Texto de um erro para mostrar (os do Supabase não são instâncias de Error). */
export const errorText = (error: unknown): string =>
  (error as { message?: string } | null)?.message || 'Erro inesperado.';
