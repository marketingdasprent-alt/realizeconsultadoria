import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PersonRecordPage from '../PersonRecordPage';

// A ficha e o cabeçalho têm os seus testes: aqui só interessa o que a página lhes liga.
const record = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('../../components/employee/EmployeeRecordView', () => ({
  EmployeeRecordView: (props: {
    onBack: () => void;
    onCreated: (id: string) => void;
    onChanged: () => void;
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
        <button type="button" onClick={props.onChanged}>
          alterada
        </button>
        <button type="button" onClick={() => props.onTabChange('documentos')}>
          documentos
        </button>
        <button type="button" onClick={() => props.onTabChange('sobre')}>
          sobre
        </button>
      </div>
    );
  },
}));
vi.mock('../../components/person/PersonAbout', () => ({ PersonAbout: () => null }));
vi.mock('../../components/person/PersonHeader', () => ({ PersonHeader: () => null }));
vi.mock('@/components/admin/PrintPreviewHost', () => ({
  PrintPreviewHost: () => <div data-testid="impressao" />,
}));
vi.mock('@/modules/workspace/components/WorkspacePage', () => ({
  WorkspacePage: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const Where = () => {
  const location = useLocation();
  return <div data-testid="onde">{location.pathname + location.search}</div>;
};

const renderAt = (url: string | { pathname: string; search?: string; state?: unknown }) => {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/colaborador/pessoas/ficha/:employeeId" element={<PersonRecordPage />} />
          <Route path="/colaborador/pessoas/novo" element={<PersonRecordPage />} />
          <Route path="/colaborador/pessoas" element={<div>diretório</div>} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { ...view, invalidate };
};

describe('PersonRecordPage', () => {
  beforeEach(() => {
    record.props = null;
    document.documentElement.classList.remove('rz-admin');
  });

  it('abre a ficha pelo id, com Sobre à frente e Ficha para o formulário', () => {
    renderAt('/colaborador/pessoas/ficha/e1?tab=recibos&empresa=c7');
    expect(record.props).toMatchObject({
      employeeId: 'e1',
      tab: 'recibos',
      defaultCompanyId: 'c7',
      profileLabel: 'Ficha',
    });
    const tabs = record.props?.leadingTabs as Array<{ value: string; label: string }>;
    expect(tabs.map(item => [item.value, item.label])).toEqual([['sobre', 'Sobre']]);
  });

  it('sem id é a criação e não mostra a ligação «Colaboradores»', () => {
    renderAt('/colaborador/pessoas/novo');
    expect(record.props).toMatchObject({ employeeId: undefined });
    expect(screen.queryByRole('link', { name: /Colaboradores/ })).toBeNull();
  });

  it('com ficha mostra a ligação para o Diretório', () => {
    renderAt('/colaborador/pessoas/ficha/e1');
    expect(screen.getByRole('link', { name: /Colaboradores/ })).toHaveAttribute(
      'href',
      '/colaborador/pessoas'
    );
  });

  it('mudar de separador escreve ?tab= e guarda o resto; Sobre limpa-o', async () => {
    renderAt('/colaborador/pessoas/ficha/e1?empresa=c7');
    await userEvent.click(screen.getByText('documentos'));
    expect(screen.getByTestId('onde')).toHaveTextContent(
      '/colaborador/pessoas/ficha/e1?empresa=c7&tab=documentos'
    );
    await userEvent.click(screen.getByText('sobre'));
    expect(screen.getByTestId('onde')).toHaveTextContent(
      '/colaborador/pessoas/ficha/e1?empresa=c7'
    );
    expect(screen.getByTestId('onde')).not.toHaveTextContent('tab=');
  });

  it('voltar leva ao Diretório', async () => {
    renderAt('/colaborador/pessoas/ficha/e1');
    await userEvent.click(screen.getByText('voltar'));
    expect(screen.getByText('diretório')).toBeInTheDocument();
  });

  it('vindo da vista Tabela, a ligação e o «voltar» regressam a ela com os filtros', async () => {
    renderAt({
      pathname: '/colaborador/pessoas/ficha/e1',
      state: { from: '/colaborador/pessoas?vista=tabela&status=all' },
    });
    expect(screen.getByRole('link', { name: /Colaboradores/ })).toHaveAttribute(
      'href',
      '/colaborador/pessoas?vista=tabela&status=all'
    );
    await userEvent.click(screen.getByText('voltar'));
    expect(screen.getByTestId('onde')).toHaveTextContent(
      '/colaborador/pessoas?vista=tabela&status=all'
    );
  });

  it('ignora um «voltar» que não seja do Diretório (nada de redirecionamentos abertos)', () => {
    renderAt({
      pathname: '/colaborador/pessoas/ficha/e1',
      state: { from: 'https://mal.example/' },
    });
    expect(screen.getByRole('link', { name: /Colaboradores/ })).toHaveAttribute(
      'href',
      '/colaborador/pessoas'
    );
  });

  it('depois de criar abre a ficha nova do Diretório', async () => {
    renderAt('/colaborador/pessoas/novo');
    await userEvent.click(screen.getByText('criada'));
    expect(screen.getByTestId('onde')).toHaveTextContent('/colaborador/pessoas/ficha/novo-id');
  });

  it('guardar ou alterar atualiza o Diretório de administração (nunca o chat)', async () => {
    const { invalidate } = renderAt('/colaborador/pessoas/ficha/e1');
    await userEvent.click(screen.getByText('alterada'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['admin', 'people-directory'] });
  });

  it('põe o tema do admin e a pré-visualização de impressão, e tira o tema ao sair', () => {
    const { unmount } = renderAt('/colaborador/pessoas/ficha/e1');
    expect(document.documentElement.classList.contains('rz-admin')).toBe(true);
    expect(screen.getByTestId('impressao')).toBeInTheDocument();
    unmount();
    expect(document.documentElement.classList.contains('rz-admin')).toBe(false);
  });
});
