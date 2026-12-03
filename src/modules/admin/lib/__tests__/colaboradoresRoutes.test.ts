import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adminEmployeeRoutes, workspaceEmployeeRoutes } from '../../hooks/useEmployeeRoutes';

const app = readFileSync(resolve(__dirname, '../../../../App.tsx'), 'utf-8');
const at = (text: string) => {
  const index = app.indexOf(text);
  expect(index, text).toBeGreaterThan(-1);
  return index;
};

describe('rotas de Colaboradores no App', () => {
  it('a ficha e a criação do Diretório estão no Workspace, atrás do EmployeesAdminGate', () => {
    const workspace = at('{/* Workspace (colaborador) */}');
    const gate = at('<Route element={<EmployeesAdminGate />}>');
    const createGate = at('<Route element={<EmployeesAdminGate requireCreate />}>');
    expect(gate).toBeGreaterThan(workspace);
    expect(at('path="/colaborador/pessoas/ficha/:employeeId"')).toBeGreaterThan(gate);
    expect(at('path="/colaborador/pessoas/novo"')).toBeGreaterThan(createGate);
    // A criação só está dentro do guarda que exige «Criar», e a ficha não
    expect(at('path="/colaborador/pessoas/ficha/:employeeId"')).toBeLessThan(createGate);
  });

  it('o perfil de colega (:userId) e o Diretório continuam como estavam', () => {
    expect(app).toContain('<Route path="/colaborador/pessoas" element={<PeoplePage />} />');
    // O Prettier pode partir o JSX em linhas: comparar sem espaço em branco
    expect(app.replace(/\s+/g, '')).toContain(
      '<Routepath="/colaborador/pessoas/:userId"element={<ColleagueProfileEntry/>}/>'
    );
  });

  it('as rotas antigas de /admin continuam a existir, atrás do AdminEmployeesRoute (links de emails e marcadores)', () => {
    const flat = app.replace(/\s+/g, '');
    expect(flat).toContain(
      '<Routepath="/admin/colaboradores"element={<AdminEmployeesRoutepage={<EmployeesPage/>}/>}/>'
    );
    expect(flat).toContain(
      '<Routepath="/admin/colaboradores/novo"element={<AdminEmployeesRoutepage={<EmployeeFormPage/>}/>}/>'
    );
    expect(flat).toContain(
      '<Routepath="/admin/colaboradores/:id"element={<AdminEmployeesRoutepage={<EmployeeFormPage/>}/>}/>'
    );
  });

  it('a página nova carrega-se à parte (o colaborador normal não descarrega o código de admin)', () => {
    expect(app).toContain("lazy(() => import('./modules/admin/pages/PersonRecordPage'))");
  });
});

describe('caminhos das páginas de colaboradores', () => {
  it('na área de admin', () => {
    expect(adminEmployeeRoutes.list).toBe('/admin/colaboradores');
    expect(adminEmployeeRoutes.record('e1')).toBe('/admin/colaboradores/e1');
  });

  it('no Workspace, com a ficha pelo id da ficha e a criação com ?empresa=', () => {
    expect(workspaceEmployeeRoutes.list).toBe('/colaborador/pessoas');
    expect(workspaceEmployeeRoutes.record('e1')).toBe('/colaborador/pessoas/ficha/e1');
    expect(workspaceEmployeeRoutes.create()).toBe('/colaborador/pessoas/novo');
    expect(workspaceEmployeeRoutes.create('c1')).toBe('/colaborador/pessoas/novo?empresa=c1');
  });
});
