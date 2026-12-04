import { useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CHAT_KEYS, directoryStaleTime } from '@/modules/messenger/lib/cache';
import { messengerService } from '@/modules/messenger/services/messengerService';
import { WorkspaceContext } from '../context/workspaceContext';
import { avatarUrl } from '../lib/avatars';

const fetchDirectory = async () => {
  const { data, error } = await messengerService.getDirectory();
  if (error) throw error;
  return data;
};

const fetchContacts = async () => {
  const { data, error } = await messengerService.getContacts();
  if (error) throw error;
  return data;
};

/**
 * URL da fotografia de uma pessoa, a partir do diretório da empresa (a mesma cache do
 * Messenger e dos Colaboradores: um só pedido para todos os avatares). null sem foto.
 */
export const useAvatarUrl = (userId: string | null | undefined): string | null => {
  // Fora da área do colaborador (ex.: admin) não há contexto: o avatar recebe a foto em src.
  const workspace = useContext(WorkspaceContext);
  const isPreview = workspace?.isPreview ?? false;
  const { data } = useQuery({
    queryKey: CHAT_KEYS.directoryFor(workspace?.user?.companyId),
    queryFn: fetchDirectory,
    enabled: !isPreview && !!userId,
    staleTime: query => directoryStaleTime(query),
    select: rows => rows.find(row => row.user_id === userId)?.avatar_path ?? null,
  });
  // Pessoas de outra empresa (chat do super admin) só estão na lista do chat. Só lê a cache
  // que o Messenger já carregou: nunca faz um pedido próprio.
  const { data: contactPath } = useQuery({
    queryKey: CHAT_KEYS.contactsFor(workspace?.user?.companyId),
    queryFn: fetchContacts,
    enabled: false,
    select: rows => rows.find(row => row.user_id === userId)?.avatar_path ?? null,
  });
  return avatarUrl(data ?? contactPath);
};
