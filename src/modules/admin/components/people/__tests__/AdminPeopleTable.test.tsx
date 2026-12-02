import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmployeeRoutes } from '../../../hooks/useEmployeeRoutes';

const page = vi.hoisted(() => ({
  props: null as null | { embedded?: boolean; routes?: EmployeeRoutes },
}));
vi.mock('../../../pages/EmployeesPage', () => ({
  default: (props: { embedded?: boolean; routes?: EmployeeRoutes }) => {
    page.props = props;
    return <div>lista de gestão</div>;
  },
}));

import AdminPeopleTable from '../AdminPeopleTable';

describe('AdminPeopleTable', () => {
  beforeEach(() => {
    page.props = null;
    document.documentElement.classList.remove('rz-admin');
  });

  it('mostra a lista de gestão sem cabeçalho próprio e com as fichas dentro de Colaboradores', () => {
    render(<AdminPeopleTable />);
    expect(screen.getByText('lista de gestão')).toBeInTheDocument();
    expect(page.props?.embedded).toBe(true);
    expect(page.props?.routes?.record('e1')).toBe('/colaborador/pessoas/ficha/e1');
  });

  it('põe o tema de administração enquanto está aberta e tira-o ao sair', () => {
    const { unmount } = render(<AdminPeopleTable />);
    expect(document.documentElement.classList.contains('rz-admin')).toBe(true);
    unmount();
    expect(document.documentElement.classList.contains('rz-admin')).toBe(false);
  });
});
