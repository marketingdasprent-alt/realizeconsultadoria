import React from 'react';
import { AdminData } from '../components/account/AdminData';
import { EmployeeData } from '../components/account/EmployeeData';
import { SettingsPage } from '../components/primitives';
import { useSettings } from '../lib/context';

const MyDataPage: React.FC = () => (
  <SettingsPage title="Os meus dados">
    {useSettings().shell === 'admin' ? <AdminData /> : <EmployeeData />}
  </SettingsPage>
);

export default MyDataPage;
