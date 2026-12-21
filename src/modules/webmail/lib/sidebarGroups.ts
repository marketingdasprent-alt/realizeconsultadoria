// Grupos da barra lateral (cada caixa e "Todas as caixas") abertos ou fechados, como no Outlook.
// A escolha fica neste browser; o que nunca foi mexido usa o valor por omissão.

const KEY = 'rz.mail.sidebar-groups';

export type GroupState = Record<string, boolean>;

export const readGroups = (): GroupState => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const clean: GroupState = {};
    for (const [id, open] of Object.entries(value)) if (typeof open === 'boolean') clean[id] = open;
    return clean;
  } catch {
    return {};
  }
};

export const saveGroups = (state: GroupState) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Sem espaço ou modo privado: a escolha vale só nesta visita.
  }
};

/** Com poucas caixas abrem-se todas; com muitas, só a que está à vista (o resto fecha). */
export const MANY_ACCOUNTS = 4;

export const isGroupOpen = (
  state: GroupState,
  id: string,
  accountCount: number,
  scope: string
): boolean => state[id] ?? (id === 'all' || accountCount <= MANY_ACCOUNTS || id === scope);
