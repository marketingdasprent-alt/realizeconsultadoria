import React, { useState } from 'react';
import { useOptionalMessenger } from '@/modules/messenger/context/useMessengerApi';
import { SendAppreciationDialog } from '@/modules/social/components/SendAppreciationDialog';
import { useAppreciations } from '@/modules/social/hooks/useAppreciations';
import { useDirectory } from '@/modules/social/hooks/useDirectory';
import { useOpenChat } from '@/modules/social/hooks/useOpenChat';
import { ProfileHeader } from '@/modules/workspace/components/profile/ProfileHeader';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { useEmployeeAvatars } from '../../hooks/useEmployeeAvatars';
import { personBadges, toColleagueProfile } from '../../lib/personProfile';
import { EmployeeActionsMenu } from '../employee/EmployeeActionsMenu';
import type { EmployeeRecord } from '../employee/EmployeeGeneralTab';

/** Envio de uma apreciação (só existe quando se pode apreciar esta pessoa). */
const AppreciationHost: React.FC<{
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ userId, open, onOpenChange }) => {
  const appreciations = useAppreciations({ userId });
  return (
    <SendAppreciationDialog
      open={open}
      onOpenChange={onOpenChange}
      recipientId={userId}
      onSend={appreciations.send}
    />
  );
};

interface PersonHeaderProps {
  employee: EmployeeRecord;
  onChanged: () => void;
}

/**
 * Cabeçalho do perfil de colega para quem gere colaboradores: o de hoje, com as marcas «Inativo» e
 * «Sem conta» e o menu de ações. Mensagem e Apreciar só para colegas ativos do diretório (com
 * conta) e que não sejam a própria pessoa.
 */
export const PersonHeader: React.FC<PersonHeaderProps> = ({ employee, onChanged }) => {
  const { user } = useWorkspace();
  const { byId, isLoading: directoryLoading } = useDirectory();
  const avatarOf = useEmployeeAvatars();
  const messenger = useOptionalMessenger();
  const openChat = useOpenChat();
  const [isAppreciating, setIsAppreciating] = useState(false);

  const userId = employee.user_id;
  // Só colegas ativos do diretório (com o diretório já carregado, para os botões não saltarem)
  const isColleague =
    !directoryLoading &&
    employee.is_active &&
    !!userId &&
    userId !== user.userId &&
    byId.has(userId);

  return (
    <>
      <ProfileHeader
        user={toColleagueProfile(employee)}
        isOwn={false}
        isOnline={userId && byId.has(userId) ? (messenger?.isOnline(userId) ?? false) : undefined}
        onMessage={isColleague ? () => openChat(userId) : undefined}
        onAppreciate={isColleague ? () => setIsAppreciating(true) : undefined}
        avatarSrc={avatarOf(userId)}
        badges={personBadges(employee)}
        menu={<EmployeeActionsMenu employee={employee} onChanged={onChanged} />}
      />
      {isColleague && (
        <AppreciationHost userId={userId} open={isAppreciating} onOpenChange={setIsAppreciating} />
      )}
    </>
  );
};
