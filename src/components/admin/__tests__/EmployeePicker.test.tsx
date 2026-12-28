import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/modules/admin/context/CompanyScopeContext', () => ({
  useActiveCompanies: () => ({
    data: [
      { id: 'realize', name: 'REALIZE' },
      { id: 'dasprent', name: ' DASPRENT' },
    ],
  }),
}));

import { EmployeePicker } from '../EmployeePicker';

const employees = [
  { id: 'e1', name: 'Luís Nunes', company_id: 'realize' },
  { id: 'e2', name: 'Ana Costa', company_id: 'dasprent' },
];

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const open = (value = '', noneLabel?: string) => {
  const onChange = vi.fn();
  render(
    <EmployeePicker
      employees={employees}
      value={value}
      onChange={onChange}
      placeholder="Selecione"
      noneLabel={noneLabel}
    />
  );
  fireEvent.click(screen.getByRole('combobox'));
  return onChange;
};
const search = (text: string) =>
  fireEvent.change(screen.getByPlaceholderText(/Procurar por nome/), { target: { value: text } });

describe('EmployeePicker', () => {
  it('mostra colaboradores de todas as empresas, com a empresa de cada um', () => {
    open();
    expect(screen.getByRole('option', { name: /Luís Nunes\s*REALIZE/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Ana Costa\s*DASPRENT/ })).toBeInTheDocument();
  });

  it('procura sem ligar a acentos e devolve o id', () => {
    const onChange = open();
    search('luis');
    expect(screen.queryByRole('option', { name: /Ana Costa/ })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: /Luís Nunes/ }));
    expect(onChange).toHaveBeenCalledWith('e1');
  });

  it('procura também pela empresa', () => {
    open();
    search('dasprent');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  it('«nenhum» limpa a escolha', () => {
    const onChange = open('e1', 'Nenhum');
    fireEvent.click(screen.getByRole('option', { name: 'Nenhum' }));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('quem já não está na lista não aparece como «nenhum»', () => {
    open('antigo', 'Nenhum');
    expect(screen.getByText('Colaborador inativo ou sem acesso')).toBeInTheDocument();
  });
});
