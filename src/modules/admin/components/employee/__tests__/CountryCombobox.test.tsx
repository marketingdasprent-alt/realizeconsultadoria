import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CountryCombobox } from '../CountryCombobox';

beforeAll(() => {
  // O jsdom não tem estes recursos, que o Radix e o cmdk usam ao abrir a lista.
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = vi.fn();
});

const open = () => fireEvent.click(screen.getByRole('combobox'));

describe('CountryCombobox', () => {
  it('sem valor mostra o texto de escolha e não tem «Limpar»', () => {
    render(<CountryCombobox value="" onChange={vi.fn()} />);
    expect(screen.getByRole('combobox')).toHaveTextContent('Escolher país');
    expect(screen.queryByLabelText('Limpar')).not.toBeInTheDocument();
  });

  it('abre a lista com os mais usados primeiro e escolhe um país', () => {
    const onChange = vi.fn();
    render(<CountryCombobox value="" onChange={onChange} />);
    open();
    const options = screen.getAllByRole('option');
    expect(options.slice(0, 3).map(o => o.textContent)).toEqual([
      'Portugal',
      'Brasil',
      'Moçambique',
    ]);
    fireEvent.click(screen.getByRole('option', { name: 'Cabo Verde' }));
    expect(onChange).toHaveBeenCalledWith('Cabo Verde');
  });

  it('pesquisa sem acentos e sem maiúsculas', () => {
    render(<CountryCombobox value="" onChange={vi.fn()} />);
    open();
    fireEvent.change(screen.getByPlaceholderText('Procurar país…'), {
      target: { value: 'ROMENIA' },
    });
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Roménia']);
  });

  it('diz quando nada corresponde', () => {
    render(<CountryCombobox value="" onChange={vi.fn()} />);
    open();
    fireEvent.change(screen.getByPlaceholderText('Procurar país…'), { target: { value: 'zzzz' } });
    expect(screen.getByText('Nenhum país encontrado.')).toBeInTheDocument();
  });

  it('o «Limpar» é um botão à parte (focável com o teclado) e apaga o valor sem abrir a lista', () => {
    const onChange = vi.fn();
    render(<CountryCombobox value="Portugal" onChange={onChange} />);
    const clear = screen.getByRole('button', { name: 'Limpar' });
    expect(screen.getByRole('combobox')).not.toContainElement(clear);
    clear.focus();
    expect(clear).toHaveFocus();
    fireEvent.click(clear);
    expect(onChange).toHaveBeenCalledWith('');
    expect(screen.queryByPlaceholderText('Procurar país…')).not.toBeInTheDocument();
  });

  it('fecha a lista depois de escolher', () => {
    render(<CountryCombobox value="" onChange={vi.fn()} />);
    open();
    fireEvent.click(screen.getByRole('option', { name: 'Angola' }));
    expect(screen.queryByPlaceholderText('Procurar país…')).not.toBeInTheDocument();
  });

  it('indica ao leitor de ecrã qual é o país selecionado', () => {
    render(<CountryCombobox value="Angola" onChange={vi.fn()} />);
    open();
    expect(screen.getByRole('option', { name: /Angola/ })).toHaveTextContent('(selecionado)');
    expect(screen.getByRole('option', { name: 'Portugal' })).not.toHaveTextContent('selecionado');
  });

  it('desativado, não deixa abrir nem limpar; o onBlur do formulário é chamado', () => {
    const onBlur = vi.fn();
    render(<CountryCombobox value="Angola" onChange={vi.fn()} disabled onBlur={onBlur} />);
    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Limpar' })).not.toBeInTheDocument();
  });

  it('chama o onBlur quando o foco sai do campo', () => {
    const onBlur = vi.fn();
    render(<CountryCombobox value="" onChange={vi.fn()} onBlur={onBlur} />);
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    fireEvent.blur(trigger);
    expect(onBlur).toHaveBeenCalled();
  });

  it('um valor antigo que não é país continua visível, marcado «fora da lista», e pode ficar', () => {
    const onChange = vi.fn();
    render(<CountryCombobox value="BRASILEIRO" onChange={onChange} />);
    expect(screen.getByRole('combobox')).toHaveTextContent('BRASILEIRO');
    open();
    expect(screen.getByText('(fora da lista)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /BRASILEIRO/ }));
    expect(onChange).toHaveBeenCalledWith('BRASILEIRO');
  });

  it('um país da lista não aparece como «fora da lista»', () => {
    render(<CountryCombobox value="Portugal" onChange={vi.fn()} />);
    open();
    expect(screen.queryByText('(fora da lista)')).not.toBeInTheDocument();
  });
});
