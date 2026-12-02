import { describe, expect, it } from 'vitest';
import type { DirectoryPerson } from '@/modules/messenger/types';
import type { DirectoryEmployee } from '../../services/employeeService';
import { mergePeople } from '../mergePeople';

const emp = (over: Partial<DirectoryEmployee> & { id: string }): DirectoryEmployee => ({
  user_id: `u-${over.id}`,
  name: `Pessoa ${over.id}`,
  position: null,
  department: null,
  company_id: 'c1',
  is_active: true,
  companies: { name: 'Acme' },
  ...over,
});

const chat = (employeeId: string, userId = `u-${employeeId}`): DirectoryPerson => ({
  userId,
  employeeId,
  name: `Pessoa ${employeeId}`,
  position: null,
  department: null,
  email: null,
});

const base = {
  chatPeople: [] as DirectoryPerson[],
  selfUserId: 'eu',
  scopeIds: null as Set<string> | null,
  teamOnly: false,
  teamEmployeeIds: new Set<string>(),
};

describe('mergePeople', () => {
  it('uma entrada por ficha, ordenada por nome', () => {
    const result = mergePeople({
      ...base,
      employees: [emp({ id: 'b', name: 'Rui' }), emp({ id: 'a', name: 'Ana' })],
    });
    expect(result.map(p => p.name)).toEqual(['Ana', 'Rui']);
  });

  it('não repete a mesma ficha', () => {
    const result = mergePeople({
      ...base,
      employees: [emp({ id: 'a' }), emp({ id: 'a' })],
      chatPeople: [chat('a'), chat('a')],
    });
    expect(result).toHaveLength(1);
  });

  it('mantém inativos e sem conta, marcados', () => {
    const result = mergePeople({
      ...base,
      employees: [
        emp({ id: 'a', is_active: false }),
        emp({ id: 'b', user_id: null }),
        emp({ id: 'c' }),
      ],
    });
    const byId = Object.fromEntries(result.map(p => [p.employeeId, p]));
    expect(byId.a).toMatchObject({ isActive: false, hasAccount: true });
    expect(byId.b).toMatchObject({ isActive: true, hasAccount: false, userId: null });
    expect(byId.c).toMatchObject({ isActive: true, hasAccount: true });
  });

  it('só há Mensagem (inChat) para quem está no diretório do chat', () => {
    const result = mergePeople({
      ...base,
      employees: [emp({ id: 'a' }), emp({ id: 'b' }), emp({ id: 'c', user_id: null })],
      chatPeople: [chat('a')],
    });
    expect(result.map(p => [p.employeeId, p.inChat])).toEqual([
      ['a', true],
      ['b', false],
      ['c', false],
    ]);
  });

  it('marca o próprio', () => {
    const result = mergePeople({
      ...base,
      selfUserId: 'u-a',
      employees: [emp({ id: 'a' }), emp({ id: 'b' })],
    });
    expect(result.find(p => p.employeeId === 'a')?.isSelf).toBe(true);
    expect(result.find(p => p.employeeId === 'b')?.isSelf).toBe(false);
  });

  it('uma pessoa sem conta nunca é o próprio', () => {
    const result = mergePeople({
      ...base,
      selfUserId: '',
      employees: [emp({ id: 'a', user_id: null })],
    });
    expect(result[0].isSelf).toBe(false);
  });

  it('respeita a empresa ou o grupo escolhido', () => {
    const result = mergePeople({
      ...base,
      scopeIds: new Set(['c2']),
      employees: [emp({ id: 'a', company_id: 'c1' }), emp({ id: 'b', company_id: 'c2' })],
    });
    expect(result.map(p => p.employeeId)).toEqual(['b']);
  });

  it('com alcance de equipa, só a equipa', () => {
    const result = mergePeople({
      ...base,
      teamOnly: true,
      teamEmployeeIds: new Set(['b']),
      employees: [emp({ id: 'a' }), emp({ id: 'b' })],
    });
    expect(result.map(p => p.employeeId)).toEqual(['b']);
  });

  it('a mesma pessoa com duas fichas dá duas entradas (a chave é a ficha)', () => {
    const result = mergePeople({
      ...base,
      employees: [
        emp({ id: 'a1', user_id: 'u-x', company_id: 'c1' }),
        emp({ id: 'a2', user_id: 'u-x', company_id: 'c2', companies: { name: 'Beta' } }),
      ],
      chatPeople: [chat('a1', 'u-x')],
    });
    expect(result.map(p => [p.employeeId, p.userId, p.companyName, p.inChat])).toEqual([
      ['a1', 'u-x', 'Acme', true],
      ['a2', 'u-x', 'Beta', false],
    ]);
  });

  it('o nome da empresa vem da ficha, sem ela fica vazio', () => {
    const result = mergePeople({ ...base, employees: [emp({ id: 'a', companies: null })] });
    expect(result[0].companyName).toBeNull();
  });

  it('a própria ficha (conta unificada) conta como «eu» e fica no alcance de equipa', () => {
    const result = mergePeople({
      ...base,
      selfUserId: 'outra-conta',
      teamOnly: true,
      teamEmployeeIds: new Set(['b']),
      ownEmployeeIds: new Set(['a']),
      employees: [emp({ id: 'a' }), emp({ id: 'b' }), emp({ id: 'c' })],
    });
    expect(result.map(p => [p.employeeId, p.isSelf])).toEqual([
      ['a', true],
      ['b', false],
    ]);
  });
});

describe('mergePeople: colegas do chat sem ficha lida (administrador só por grupo)', () => {
  // A base só deixa este administrador ler a própria ficha: os colegas vêm do chat
  const onlyOwn = {
    ...base,
    selfUserId: 'u-eu',
    viewerCompanyId: 'c1',
    employees: [emp({ id: 'eu', user_id: 'u-eu' })],
    chatPeople: [chat('b'), chat('a')],
  };

  it('continuam a aparecer, sem ficha para abrir, com Mensagem', () => {
    const result = mergePeople(onlyOwn);
    expect(result.map(p => [p.employeeId, p.hasRecord, p.inChat])).toEqual([
      ['a', false, true],
      ['b', false, true],
      ['eu', true, false],
    ]);
    expect(result[0]).toMatchObject({ isActive: true, hasAccount: true, isSelf: false });
  });

  it('só as fichas lidas têm ficha para abrir', () => {
    const result = mergePeople({
      ...onlyOwn,
      employees: [emp({ id: 'eu', user_id: 'u-eu' }), emp({ id: 'a' })],
    });
    expect(result.map(p => [p.employeeId, p.hasRecord])).toEqual([
      ['a', true],
      ['b', false],
      ['eu', true],
    ]);
  });

  it('sem fichas lidas (ainda a carregar ou com erro) dá os colegas do chat como sempre', () => {
    const result = mergePeople({ ...onlyOwn, employees: [] });
    expect(result.map(p => p.employeeId)).toEqual(['a', 'b']);
  });

  it('não repete um colega do chat', () => {
    const result = mergePeople({ ...onlyOwn, chatPeople: [chat('a'), chat('a')] });
    expect(result.filter(p => p.employeeId === 'a')).toHaveLength(1);
  });

  it('com empresa escolhida diferente da de quem vê, os colegas do chat não entram', () => {
    expect(mergePeople({ ...onlyOwn, scopeIds: new Set(['c2']) }).map(p => p.employeeId)).toEqual(
      []
    );
    expect(mergePeople({ ...onlyOwn, scopeIds: new Set(['c1']) }).map(p => p.employeeId)).toEqual([
      'a',
      'b',
      'eu',
    ]);
  });

  it('com alcance de equipa, só a equipa (e o próprio) também entre os colegas do chat', () => {
    const result = mergePeople({
      ...onlyOwn,
      teamOnly: true,
      teamEmployeeIds: new Set(['b']),
      ownEmployeeIds: new Set(['eu']),
    });
    expect(result.map(p => p.employeeId)).toEqual(['b', 'eu']);
  });
});
