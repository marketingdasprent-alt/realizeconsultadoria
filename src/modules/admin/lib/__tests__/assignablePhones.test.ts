import { describe, it, expect } from 'vitest';
import { filterAssignablePhones, type AssignablePhone } from '../assignablePhones';

const RAZAO = 'company-razao';
const OUTRA = 'company-outra';

const phone = (
  id: string,
  company_id: string,
  employee_id: string | null = null
): AssignablePhone & { company_id: string } => ({ id, company_id, employee_id });

describe('filterAssignablePhones', () => {
  it('mostra SIMs livres', () => {
    const phones = [phone('livre', RAZAO)];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle' });
    expect(result.map(p => p.id)).toEqual(['livre']);
  });

  it('mostra o SIM já atribuído ao próprio colaborador na Lista de Cartões SIM', () => {
    const phones = [phone('do-proprio', RAZAO, 'rafaelle')];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle' });
    expect(result.map(p => p.id)).toEqual(['do-proprio']);
  });

  it('esconde SIMs atribuídos a outra pessoa', () => {
    const phones = [phone('de-outro', RAZAO, 'valdir')];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle' });
    expect(result).toEqual([]);
  });

  it('mostra SIMs livres de qualquer empresa, mesmo com colaborador escolhido', () => {
    const phones = [phone('outra-empresa', OUTRA), phone('razao', RAZAO)];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle' });
    expect(result.map(p => p.id)).toEqual(['outra-empresa', 'razao']);
  });

  it('mantém o SIM desta atribuição ao editar, mesmo que tenha dono', () => {
    const phones = [phone('nesta-atribuicao', RAZAO, 'outro-id')];
    const result = filterAssignablePhones(phones, {
      employeeId: 'rafaelle',
      assignedPhoneIds: ['nesta-atribuicao'],
    });
    expect(result.map(p => p.id)).toEqual(['nesta-atribuicao']);
  });

  it('sem colaborador escolhido mostra só SIMs livres de todas as empresas', () => {
    const phones = [phone('a', RAZAO), phone('b', OUTRA), phone('c', RAZAO, 'valdir')];
    const result = filterAssignablePhones(phones, {});
    expect(result.map(p => p.id)).toEqual(['a', 'b']);
  });
});
