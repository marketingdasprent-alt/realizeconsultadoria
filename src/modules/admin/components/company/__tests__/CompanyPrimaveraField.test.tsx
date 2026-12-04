import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CompanyPrimaveraField } from '../CompanyPrimaveraField';

vi.mock('@/modules/workspace/components/RzSelect', () => ({
  RzSelect: ({
    value,
    onChange,
    options,
    ariaLabel,
  }: {
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
    ariaLabel?: string;
  }) => (
    <select aria-label={ariaLabel} value={value} onChange={e => onChange(e.target.value)}>
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

vi.mock('../../../hooks/usePrimaveraCompanies', () => ({
  usePrimaveraCompanies: () => ({
    companies: [
      { code: 'REALIZE', name: 'Realize Consultadoria, Lda' },
      { code: 'PROP', name: 'URBANGO, LDA' },
    ],
    isLoading: false,
    error: null,
  }),
}));

const select = () =>
  screen.getByLabelText('Entidade patronal por omissão (PRIMAVERA)') as HTMLSelectElement;

describe('CompanyPrimaveraField', () => {
  it('mostra os nomes da BD e grava o código', () => {
    const onChange = vi.fn();
    render(<CompanyPrimaveraField value="" onChange={onChange} />);
    expect([...select().options].map(option => option.text)).toEqual([
      'Sem entidade patronal',
      'Realize Consultadoria, Lda',
      'URBANGO, LDA',
    ]);
    fireEvent.change(select(), { target: { value: 'PROP' } });
    expect(onChange).toHaveBeenCalledWith('PROP');
  });

  it('uma entidade que já não está ativa continua visível', () => {
    render(<CompanyPrimaveraField value="ANTIGA" onChange={vi.fn()} />);
    expect(select().value).toBe('ANTIGA');
    expect(screen.getByText('ANTIGA (inativa)')).toBeInTheDocument();
  });
});
