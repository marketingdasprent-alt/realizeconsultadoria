import { useQuery } from '@tanstack/react-query';
import { supportService } from '../services/supportService';

export const SUPPORT_OPTIONS_KEY = ['support', 'options'] as const;

/** Equipas e assuntos ativos (novo pedido e Configurações → Suporte): uma consulta só. */
export const useSupportOptions = (enabled = true) =>
  useQuery({
    queryKey: SUPPORT_OPTIONS_KEY,
    queryFn: async () => {
      const { data, error } = await supportService.listOptions();
      if (error) throw error;
      return data;
    },
    enabled,
    staleTime: 10 * 60_000,
  });
