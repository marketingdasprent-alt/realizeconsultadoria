import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PeopleViewSwitch } from '../PeopleViewSwitch';

describe('PeopleViewSwitch', () => {
  it('marca a vista atual e avisa quando se escolhe a outra', async () => {
    const onChange = vi.fn();
    render(<PeopleViewSwitch value="cartoes" onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Cartões' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Tabela' })).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Tabela' }));
    expect(onChange).toHaveBeenCalledWith('tabela');
  });
});
