import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';

/** Endereço antigo da equipa de suporte: a mesma coisa em Tickets, com o ticket do aviso (?t=). */
export const TicketsRedirect: React.FC = () => {
  const { search } = useLocation();
  return <Navigate to={{ pathname: ROUTES.EMPLOYEE.TICKETS, search }} replace />;
};
