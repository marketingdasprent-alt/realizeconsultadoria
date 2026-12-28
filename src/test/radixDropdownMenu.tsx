import type { ReactNode } from 'react';

// O menu da Radix não abre no jsdom: gatilho e itens como botões simples, sempre à vista.
interface Children {
  children: ReactNode;
}
const Fragment = ({ children }: Children) => <>{children}</>;

export const DropdownMenu = Fragment;
export const DropdownMenuTrigger = Fragment;
export const DropdownMenuContent = Fragment;
export const DropdownMenuSeparator = () => null;
export const DropdownMenuItem = ({ children, onSelect }: Children & { onSelect: () => void }) => (
  <button type="button" role="menuitem" onClick={onSelect}>
    {children}
  </button>
);
