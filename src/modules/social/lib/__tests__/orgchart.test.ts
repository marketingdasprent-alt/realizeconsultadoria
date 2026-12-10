import { describe, expect, it } from 'vitest';
import type { DirectoryPerson } from '@/modules/messenger/types';
import { NO_DEPARTMENT, buildOrgChart, isLead, rankOf } from '../orgchart';

const person = (name: string, department: string | null, position: string | null = null) =>
  ({
    userId: name,
    employeeId: name,
    name,
    department,
    position,
    email: null,
  }) satisfies DirectoryPerson;

const PEOPLE = [
  person('Rui', 'Operações', 'Motorista'),
  person('Ana', 'Operações', 'Coordenadora'),
  person('Marta', 'Direção', 'Diretora'),
  person('Pedro', null, 'Estagiário'),
  person('Inês', 'Financeiro', 'Contabilista'),
];

describe('organograma', () => {
  it('reconhece cargos de chefia', () => {
    expect(isLead({ position: 'Gestora de Operações' })).toBe(true);
    expect(isLead({ position: 'Responsável de Armazém' })).toBe(true);
    expect(isLead({ position: 'Motorista' })).toBe(false);
    expect(isLead({ position: null })).toBe(false);
  });

  it('põe a direção no topo e "Outros" no fim', () => {
    const chart = buildOrgChart(PEOPLE);
    expect(chart.board?.name).toBe('Direção');
    expect(chart.departments.map(d => d.name)).toEqual(['Financeiro', 'Operações', NO_DEPARTMENT]);
    expect(chart.total).toBe(5);
  });

  it('coroa só para quem lidera o departamento pelas funções', () => {
    const people = [
      person('Luiz', 'TVDE', 'Diretor TVDE'),
      person('Bruno', 'TVDE', 'Assist. TVDE'),
      person('Inês', 'TVDE', 'Gestor TVDE'),
      person('Arthur', 'Frota', 'Gestor de Frota'),
    ];
    const chart = buildOrgChart(people, '', [
      { employeeId: 'Luiz', department: 'TVDE' },
      { employeeId: 'Inês', department: 'TVDE' },
      { employeeId: 'Inês', department: 'frota' },
    ]);
    const tvde = chart.departments.find(d => d.name === 'TVDE');
    const frota = chart.departments.find(d => d.name === 'Frota');
    expect(tvde?.leads).toEqual(['Luiz', 'Inês']);
    expect(tvde?.people.map(p => p.name)).toEqual(['Luiz', 'Inês', 'Bruno']);
    // A Inês lidera a Frota pela função: entra na coluna, à frente, e o Gestor de Frota fica sem coroa.
    expect(frota?.people.map(p => p.name)).toEqual(['Inês', 'Arthur']);
    expect(frota?.leads).toEqual(['Inês']);
    expect(chart.total).toBe(4);
    // Sem a lista (ou se a leitura falhar), ninguém tem coroa.
    expect(buildOrgChart(people).departments.every(d => d.leads.length === 0)).toBe(true);
    expect(rankOf('CEO')).toBe(2);
    expect(rankOf('Chefe de Oficina')).toBe(1);
    expect(rankOf('Mecânico')).toBe(0);
  });

  it('chefias primeiro dentro do departamento', () => {
    const ops = buildOrgChart(PEOPLE).departments.find(d => d.name === 'Operações');
    expect(ops?.people.map(p => p.name)).toEqual(['Ana', 'Rui']);
  });

  it('pesquisa por pessoa ou por departamento', () => {
    expect(buildOrgChart(PEOPLE, 'rui').departments.map(d => d.name)).toEqual(['Operações']);
    expect(buildOrgChart(PEOPLE, 'rui').board).toBeNull();
    const byDept = buildOrgChart(PEOPLE, 'opera');
    expect(byDept.departments[0].people).toHaveLength(2);
    expect(buildOrgChart(PEOPLE, 'xyz').total).toBe(0);
  });
});
