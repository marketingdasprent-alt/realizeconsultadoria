import { createContext, useContext } from 'react';
import type { SettingsShell } from './nav';

export interface SettingsContextValue {
  shell: SettingsShell;
  /** Endereço de base (`/colaborador/definicoes` ou `/admin/configuracoes`). */
  base: string;
}

export const SettingsContext = createContext<SettingsContextValue>({
  shell: 'employee',
  base: '/colaborador/definicoes',
});

export const useSettings = (): SettingsContextValue => useContext(SettingsContext);
