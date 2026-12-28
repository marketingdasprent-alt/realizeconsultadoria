/** Campo de texto ou lista das Definições. */
export const FIELD =
  'h-9 w-full rounded-lg border border-rz-line bg-transparent px-3 text-[15px] text-rz-ink placeholder:text-rz-muted focus:outline-none focus-visible:border-rz-primary focus-visible:ring-1 focus-visible:ring-rz-primary disabled:opacity-50';

/** Lista nativa: as opções abertas precisam de fundo próprio no tema escuro. */
export const SELECT = `${FIELD} pr-8 [&>option]:bg-rz-canvas [&>option]:text-rz-ink`;

export const TEXTAREA = FIELD.replace('h-9', 'min-h-[96px] py-2');
