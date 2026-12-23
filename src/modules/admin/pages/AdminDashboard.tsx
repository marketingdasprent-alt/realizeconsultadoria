import { useContext } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import { WorkspaceContext } from '@/modules/workspace/context/workspaceContext';
import { DashboardStats } from '../components/DashboardStats';
import { AbsentTodayCard } from '../components/AbsentTodayCard';
import { useDashboardOverview } from '../hooks/useDashboardOverview';
import { greetingName } from '../lib/greetingName';

const greeting = (hour: number) => (hour < 12 ? 'Bom dia' : hour < 20 ? 'Boa tarde' : 'Boa noite');

const AdminDashboard = () => {
  const { user } = useAuth();
  // Só existe nas contas com ficha (contas unificadas); no painel só de admin é null.
  const workspace = useContext(WorkspaceContext);
  const { data } = useDashboardOverview();
  const name = greetingName(workspace?.user.name, user?.user_metadata?.name, user?.email);
  const today = new Date().toLocaleDateString('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`${greeting(new Date().getHours())}${name ? `, ${name}` : ''}`}
        description={<span className="first-letter:uppercase">{today}</span>}
      />

      <CompanyScopeNotice />

      <DashboardStats data={data} />

      <AbsentTodayCard absent={data?.absentToday} />
    </div>
  );
};

export default AdminDashboard;
