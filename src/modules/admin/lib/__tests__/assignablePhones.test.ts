import { describe, it, expect } from 'vitest';
import { filterAssignablePhones, type AssignablePhone } from '../assignablePhones';

const RAZAO = 'company-razao';
const OUTRA = 'company-outra';

const phone = (
  id: string,
  company_id: string,
  employee_id: string | null = null
): AssignablePhone => ({ id, company_id, employee_id });

describe('filterAssignablePhones', () => {
  it('mostra SIMs livres da empresa do colaborador', () => {
    const phones = [phone('livre', RAZAO)];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle', companyId: RAZAO });
    expect(result.map(p => p.id)).toEqual(['livre']);
  });

  it('mostra o SIM já atribuído ao próprio colaborador na Lista de Cartões SIM', () => {
    const phones = [phone('do-proprio', RAZAO, 'rafaelle')];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle', companyId: RAZAO });
    expect(result.map(p => p.id)).toEqual(['do-proprio']);
  });

  it('esconde SIMs atribuídos a outra pessoa', () => {
    const phones = [phone('de-outro', RAZAO, 'valdir')];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle', companyId: RAZAO });
    expect(result).toEqual([]);
  });

  it('esconde SIMs de outra empresa quando a empresa do colaborador é conhecida', () => {
    const phones = [phone('outra-empresa', OUTRA), phone('razao', RAZAO)];
    const result = filterAssignablePhones(phones, { employeeId: 'rafaelle', companyId: RAZAO });
    expect(result.map(p => p.id)).toEqual(['razao']);
  });

  it('mantém o SIM desta atribuição ao editar, mesmo que tenha dono', () => {
    const phones = [phone('nesta-atribuicao', RAZAO, 'outro-id')];
    const result = filterAssignablePhones(phones, {
      employeeId: 'rafaelle',
      companyId: RAZAO,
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
