import React from 'react';
import { useAppreciations } from '@/modules/social/hooks/useAppreciations';
import { AppreciationsCard } from '@/modules/workspace/components/profile/AppreciationsCard';
import { ProfileInfoCard } from '@/modules/workspace/components/profile/ProfileInfoCard';
import { usePersonWorkContacts } from '../../hooks/usePersonWorkContacts';
import { toColleagueProfile } from '../../lib/personProfile';
import type { EmployeeRecord } from '../employee/EmployeeGeneralTab';

const Appreciations: React.FC<{ userId: string }> = ({ userId }) => {
  const appreciations = useAppreciations({ userId });
  return <AppreciationsCard received={appreciations.received} isOwn={false} />;
};

/** Separador «Sobre»: a informação e as apreciações do perfil de colega (as apreciações só com conta). */
export const PersonAbout: React.FC<{ employee: EmployeeRecord }> = ({ employee }) => {
  // Só o email e o telemóvel da empresa atribuídos à pessoa; nunca os pessoais da ficha.
  const { data: workContacts } = usePersonWorkContacts(employee.id);
  return (
    <div className={employee.user_id ? 'grid gap-4 lg:grid-cols-[1fr_380px]' : 'grid gap-4'}>
      <ProfileInfoCard user={toColleagueProfile(employee, workContacts)} isOwn={false} />
      {employee.user_id && <Appreciations userId={employee.user_id} />}
    </div>
  );
};
