import { describe, expect, it } from 'vitest';
import { allowedRecordTabs, resolveRecordTab } from '../employeeRecordTabs';

describe('allowedRecordTabs', () => {
  it('na criação só há o Perfil', () => {
    const tabs = allowedRecordTabs({ isEditMode: false, canEdit: true, canVacation: true });
    expect([...tabs]).toEqual(['perfil']);
  });

  it('quem edita tem todos os separadores', () => {
    const tabs = allowedRecordTabs({ isEditMode: true, canEdit: true, canVacation: true });
    expect([...tabs].sort()).toEqual(
      [
        'perfil',
        'ferias',
        'documentos',
        'recibos',
        'financeiro',
        'anexos',
        'emails',
        'pastas',
      ].sort()
    );
  });

  it('só férias: Perfil e Férias', () => {
    const tabs = allowedRecordTabs({ isEditMode: true, canEdit: false, canVacation: true });
    expect([...tabs].sort()).toEqual(['ferias', 'perfil']);
  });

  it('editar sem férias: não inclui Férias', () => {
    const tabs = allowedRecordTabs({ isEditMode: true, canEdit: true, canVacation: false });
    expect(tabs.has('ferias')).toBe(false);
    expect(tabs.has('documentos')).toBe(true);
  });
});

describe('resolveRecordTab', () => {
  const allowed = allowedRecordTabs({ isEditMode: true, canEdit: true, canVacation: false });

  it('aceita um separador permitido', () => {
    expect(resolveRecordTab('documentos', allowed)).toBe('documentos');
  });

  it('um valor inválido, vazio ou em falta dá o Perfil', () => {
    expect(resolveRecordTab('xpto', allowed)).toBe('perfil');
    expect(resolveRecordTab('', allowed)).toBe('perfil');
    expect(resolveRecordTab(null, allowed)).toBe('perfil');
    expect(resolveRecordTab(undefined, allowed)).toBe('perfil');
  });

  it('um separador sem permissão dá o Perfil', () => {
    expect(resolveRecordTab('ferias', allowed)).toBe('perfil');
  });

  it('não confunde nomes herdados do objeto com separadores', () => {
    expect(resolveRecordTab('constructor', allowed)).toBe('perfil');
    expect(resolveRecordTab('__proto__', allowed)).toBe('perfil');
  });
});

describe('separadores acrescentados e separador por omissão', () => {
  it('extra só conta ao editar', () => {
    const creating = allowedRecordTabs({
      isEditMode: false,
      canEdit: true,
      canVacation: true,
      extra: ['sobre'],
    });
    expect(creating.has('sobre')).toBe(false);
    const editing = allowedRecordTabs({
      isEditMode: true,
      canEdit: false,
      canVacation: false,
      extra: ['sobre'],
    });
    expect([...editing].sort()).toEqual(['perfil', 'sobre']);
  });

  it('sem acesso a salários: sem Recibos nem Financeiro', () => {
    const allowed = allowedRecordTabs({
      isEditMode: true,
      canEdit: true,
      canVacation: true,
      canFinance: false,
    });
    expect(allowed.has('recibos')).toBe(false);
    expect(allowed.has('financeiro')).toBe(false);
    expect(allowed.has('documentos')).toBe(true);
    expect(resolveRecordTab('financeiro', allowed)).toBe('perfil');
  });

  it('aceita o separador acrescentado e usa o fallback quando o pedido é inválido', () => {
    const allowed = allowedRecordTabs({
      isEditMode: true,
      canEdit: true,
      canVacation: true,
      extra: ['sobre'],
    });
    expect(resolveRecordTab('sobre', allowed, 'sobre')).toBe('sobre');
    expect(resolveRecordTab('perfil', allowed, 'sobre')).toBe('perfil');
    expect(resolveRecordTab(null, allowed, 'sobre')).toBe('sobre');
    expect(resolveRecordTab('xpto', allowed, 'sobre')).toBe('sobre');
  });
});
