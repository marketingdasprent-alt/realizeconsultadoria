/** Separadores da ficha de um colaborador, pela ordem em que aparecem. */
export const RECORD_TABS = [
  'perfil',
  'ferias',
  'documentos',
  'recibos',
  'financeiro',
  'anexos',
  'emails',
  'pastas',
] as const;

export type RecordTab = (typeof RECORD_TABS)[number];

export const isRecordTab = (value: string): value is RecordTab =>
  (RECORD_TABS as readonly string[]).includes(value);

/** Separadores que a pessoa pode abrir: o Perfil é sempre; os outros dependem das permissões. */
export const allowedRecordTabs = (access: {
  isEditMode: boolean;
  canEdit: boolean;
  canVacation: boolean;
  /** Recibos e Financeiro: não para quem está sem acesso a salários (por omissão, sim). */
  canFinance?: boolean;
  /** Separadores acrescentados por quem usa a ficha (por exemplo «sobre»), só ao editar. */
  extra?: readonly string[];
}): ReadonlySet<string> => {
  const tabs = new Set<string>(['perfil']);
  if (!access.isEditMode) return tabs;
  for (const value of access.extra ?? []) tabs.add(value);
  if (access.canVacation) tabs.add('ferias');
  if (access.canEdit) {
    for (const tab of RECORD_TABS) if (tab !== 'perfil' && tab !== 'ferias') tabs.add(tab);
    if (access.canFinance === false) {
      tabs.delete('recibos');
      tabs.delete('financeiro');
    }
  }
  return tabs;
};

/**
 * O separador pedido (por exemplo em `?tab=`); se for inválido ou sem permissão, o separador por
 * omissão (o Perfil, ou o primeiro de quem usa a ficha).
 */
export const resolveRecordTab = (
  requested: string | null | undefined,
  allowed: ReadonlySet<string>,
  fallback = 'perfil'
): string => (requested && allowed.has(requested) ? requested : fallback);
