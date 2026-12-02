import { useEffect } from 'react';

/**
 * Põe a página no tema do admin (`html.rz-admin`: margens e retoques das páginas de gestão)
 * enquanto `enabled`. Quem tem o seu próprio painel de administração já tem o tema.
 */
export const useAdminTheme = (enabled: boolean): void => {
  useEffect(() => {
    if (!enabled) return;
    document.documentElement.classList.add('rz-admin');
    return () => document.documentElement.classList.remove('rz-admin');
  }, [enabled]);
};
