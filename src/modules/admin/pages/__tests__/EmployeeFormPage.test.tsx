import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import EmployeeFormPage from '../EmployeeFormPage';

// A ficha em si tem os seus testes: aqui só interessa o que a página lhe liga ao endereço.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ role: 'admin' }) }));
const record = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('../../components/employee/EmployeeRecordView', () => ({
  EmployeeRecordView: (props: {
    employeeId?: string;
    onBack: () => void;
    onCreated: (id: string) => void;
    onTabChange: (tab: string) => void;
  }) => {
    record.props = props;
    return (
      <div>
        <button type="button" onClick={props.onBack}>
          voltar
        </button>
        <button type="button" onClick={() => props.onCreated('novo-id')}>
          criada
        </button>
        <button type="button" onClick={() => props.onTabChange('documentos')}>
          documentos
        </button>
        <button type="button" onClick={() => props.onTabChange('perfil')}>
          perfil
        </button>
      </div>
    );
  },
}));

const Where = () => {
  const location = useLocation();
  return <div data-testid="onde">{location.pathname + location.search}</div>;
};

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin/colaboradores/novo" element={<EmployeeFormPage />} />
        <Route path="/admin/colaboradores/:id" element={<EmployeeFormPage />} />
        <Route path="/admin/colaboradores" element={<div>lista</div>} />
      </Routes>
      <Where />
    </MemoryRouter>
  );

describe('EmployeeFormPage', () => {
  it('passa o id, o tab e a empresa do endereço à ficha', () => {
    renderAt('/admin/colaboradores/e1?tab=recibos&empresa=c7');
    expect(record.props).toMatchObject({
      employeeId: 'e1',
      tab: 'recibos',
      defaultCompanyId: 'c7',
    });
  });

  it('sem id nem tab, é a criação e o tab vem vazio', () => {
    renderAt('/admin/colaboradores/novo');
    expect(record.props).toMatchObject({ employeeId: undefined, tab: null });
  });

  it('mudar de separador escreve ?tab= no endereço e guarda o resto', async () => {
    renderAt('/admin/colaboradores/e1?empresa=c7');
    await userEvent.click(screen.getByText('documentos'));
    expect(screen.getByTestId('onde')).toHaveTextContent(
      '/admin/colaboradores/e1?empresa=c7&tab=documentos'
    );
  });

  it('voltar ao Perfil tira o ?tab= do endereço', async () => {
    renderAt('/admin/colaboradores/e1?tab=documentos');
    await userEvent.click(screen.getByText('perfil'));
    expect(screen.getByTestId('onde')).toHaveTextContent('/admin/colaboradores/e1');
    expect(screen.getByTestId('onde')).not.toHaveTextContent('tab=');
  });

  it('voltar leva à lista de colaboradores', async () => {
    renderAt('/admin/colaboradores/e1');
    await userEvent.click(screen.getByText('voltar'));
    expect(screen.getByTestId('onde')).toHaveTextContent('/admin/colaboradores');
    expect(screen.getByText('lista')).toBeInTheDocument();
  });

  it('depois de criar, abre a ficha nova', async () => {
    renderAt('/admin/colaboradores/novo');
    await userEvent.click(screen.getByText('criada'));
    expect(screen.getByTestId('onde')).toHaveTextContent('/admin/colaboradores/novo-id');
  });
});
