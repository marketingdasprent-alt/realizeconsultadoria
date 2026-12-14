import { describe, expect, it } from 'vitest';
import type { EmployeeRecord } from '../../components/employee/EmployeeGeneralTab';
import { personBadges, toColleagueProfile } from '../personProfile';

const ANA = {
  id: 'e1',
  user_id: 'u1',
  name: 'Ana Silva',
  email: 'ana@exemplo.pt',
  phone: '910000000',
  position: 'Contabilista',
  department: 'Financeiro',
  company_id: 'c1',
  is_active: true,
  hire_date: '2024-02-01',
  companies: { name: 'Acme Lda' },
} as unknown as EmployeeRecord;

describe('toColleagueProfile', () => {
  it('traduz a ficha para o perfil de colega, sem a data de admissão', () => {
    expect(toColleagueProfile(ANA)).toEqual({
      userId: 'u1',
      employeeId: 'e1',
      companyId: 'c1',
      name: 'Ana Silva',
      email: '',
      position: 'Contabilista',
      department: 'Financeiro',
      companyName: 'Acme Lda',
      phone: null,
      hireDate: null,
    });
  });

  it('usa só os contactos da empresa, nunca o email e telefone pessoais da ficha', () => {
    const profile = toColleagueProfile(ANA, { email: 'ana@empresa.pt', phone: '930000000' });
    expect(profile.email).toBe('ana@empresa.pt');
    expect(profile.phone).toBe('930000000');
    expect(JSON.stringify(profile)).not.toContain('910000000');
    expect(JSON.stringify(profile)).not.toContain('ana@exemplo.pt');
  });

  it('uma pessoa sem conta fica com userId vazio e sem empresa conhecida', () => {
    const profile = toColleagueProfile({ ...ANA, user_id: null, companies: undefined });
    expect(profile.userId).toBe('');
    expect(profile.companyName).toBeNull();
  });
});

describe('personBadges', () => {
  it('ativo e com conta não tem marcas', () => {
    expect(personBadges(ANA)).toEqual([]);
  });

  it('marca os inativos e os sem conta', () => {
    expect(personBadges({ is_active: false, user_id: 'u1' })).toEqual(['Inativo']);
    expect(personBadges({ is_active: true, user_id: null })).toEqual(['Sem conta']);
    expect(personBadges({ is_active: false, user_id: null })).toEqual(['Inativo', 'Sem conta']);
  });
});
