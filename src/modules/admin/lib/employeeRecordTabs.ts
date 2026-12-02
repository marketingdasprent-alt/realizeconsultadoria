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
}): ReadonlySet<RecordTab> => {
  const tabs = new Set<RecordTab>(['perfil']);
  if (!access.isEditMode) return tabs;
  if (access.canVacation) tabs.add('ferias');
  if (access.canEdit) {
    for (const tab of RECORD_TABS) if (tab !== 'perfil' && tab !== 'ferias') tabs.add(tab);
  }
  return tabs;
};

/** O separador pedido (por exemplo em `?tab=`); se for inválido ou sem permissão, o Perfil. */
export const resolveRecordTab = (
  requested: string | null | undefined,
  allowed: ReadonlySet<RecordTab>
): RecordTab =>
  requested && isRecordTab(requested) && allowed.has(requested) ? requested : 'perfil';
