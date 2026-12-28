// Quem recebe o aviso de um pedido de ausência. Sem dependências do Deno, para se poder testar.

interface EmailRow {
  email: string | null;
}

const emailsOf = (rows: readonly EmailRow[] | null | undefined): string[] => [
  ...new Set((rows ?? []).map(row => row.email?.trim().toLowerCase() ?? '').filter(Boolean)),
];

/**
 * Os diretores do departamento de quem pede; sem diretor (ou se a leitura falhou), a lista geral
 * das notificações de ausências.
 */
export const absenceNoticeEmails = (
  directors: readonly EmailRow[] | null | undefined,
  general: readonly EmailRow[] | null | undefined
): string[] => {
  const chosen = emailsOf(directors);
  return chosen.length > 0 ? chosen : emailsOf(general);
};
