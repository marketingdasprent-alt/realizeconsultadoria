import React from 'react';
import { useAdminTheme } from '@/components/layout/useAdminTheme';
import EmployeesPage from '../../pages/EmployeesPage';
import { workspaceEmployeeRoutes } from '../../hooks/useEmployeeRoutes';

/**
 * Vista «Tabela» do Diretório de administração: a lista de gestão de sempre (estados, acessos,
 * documentos, mover de empresa), com as fichas a abrir dentro de Colaboradores. Carrega-se à parte.
 */
const AdminPeopleTable: React.FC = () => {
  useAdminTheme(true);
  return <EmployeesPage embedded routes={workspaceEmployeeRoutes} />;
};

export default AdminPeopleTable;
