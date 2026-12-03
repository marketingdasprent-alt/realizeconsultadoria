import { describe, expect, it } from 'vitest';
import { workspaceEmployeeTarget } from '../legacyEmployeeRoutes';

describe('workspaceEmployeeTarget (endereços antigos de colaboradores)', () => {
  it('a lista vai para a vista «Tabela» do Diretório, com os mesmos filtros', () => {
    expect(workspaceEmployeeTarget('/admin/colaboradores', '', '')).toBe(
      '/colaborador/pessoas?vista=tabela'
    );
    expect(
      workspaceEmployeeTarget('/admin/colaboradores', '?status=all&empresa=c1&q=ana', '')
    ).toBe('/colaborador/pessoas?status=all&empresa=c1&q=ana&vista=tabela');
    expect(workspaceEmployeeTarget('/admin/colaboradores/', '?aniversarios=1', '')).toBe(
      '/colaborador/pessoas?aniversarios=1&vista=tabela'
    );
  });

  it('a lista já com vista não a duplica', () => {
    expect(workspaceEmployeeTarget('/admin/colaboradores', '?vista=tabela&status=all', '')).toBe(
      '/colaborador/pessoas?vista=tabela&status=all'
    );
  });

  it('a criação mantém a empresa', () => {
    expect(workspaceEmployeeTarget('/admin/colaboradores/novo', '', '')).toBe(
      '/colaborador/pessoas/novo'
    );
    expect(workspaceEmployeeTarget('/admin/colaboradores/novo', '?empresa=c1', '')).toBe(
      '/colaborador/pessoas/novo?empresa=c1'
    );
  });

  it('a ficha mantém o separador e o resto do endereço', () => {
    expect(workspaceEmployeeTarget('/admin/colaboradores/e1', '?tab=documentos', '#x')).toBe(
      '/colaborador/pessoas/ficha/e1?tab=documentos#x'
    );
    expect(workspaceEmployeeTarget('/admin/colaboradores/e1', '', '')).toBe(
      '/colaborador/pessoas/ficha/e1'
    );
  });

  it('não distingue maiúsculas (o router também não)', () => {
    expect(workspaceEmployeeTarget('/admin/Colaboradores/e1', '?tab=ficha', '')).toBe(
      '/colaborador/pessoas/ficha/e1?tab=ficha'
    );
    expect(workspaceEmployeeTarget('/admin/COLABORADORES', '', '')).toBe(
      '/colaborador/pessoas?vista=tabela'
    );
    expect(workspaceEmployeeTarget('/admin/colaboradores/NOVO', '?empresa=c1', '')).toBe(
      '/colaborador/pessoas/novo?empresa=c1'
    );
  });

  it('outros endereços não são tocados', () => {
    expect(workspaceEmployeeTarget('/admin/empresas', '', '')).toBeNull();
    expect(workspaceEmployeeTarget('/admin/colaboradoresx', '', '')).toBeNull();
    expect(workspaceEmployeeTarget('/colaborador/pessoas', '', '')).toBeNull();
    expect(workspaceEmployeeTarget('/admin/colaboradores/e1/extra', '', '')).toBeNull();
  });
});
