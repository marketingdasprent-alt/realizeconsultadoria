// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { absenceNoticeEmails } from '../../../supabase/functions/_shared/absence-recipients';

const GENERAL = [{ email: 'rh@empresa-a.pt' }];

describe('absenceNoticeEmails', () => {
  it('avisa só os diretores do departamento quando existem', () => {
    const directors = [{ email: 'dir1@empresa-a.pt' }, { email: 'dir2@empresa-a.pt' }];
    expect(absenceNoticeEmails(directors, GENERAL)).toEqual([
      'dir1@empresa-a.pt',
      'dir2@empresa-a.pt',
    ]);
  });

  it('sem diretor, ou se a leitura falhou, usa a lista de sempre', () => {
    expect(absenceNoticeEmails([], GENERAL)).toEqual(['rh@empresa-a.pt']);
    expect(absenceNoticeEmails(null, GENERAL)).toEqual(['rh@empresa-a.pt']);
    expect(absenceNoticeEmails([{ email: ' ' }, { email: null }], GENERAL)).toEqual([
      'rh@empresa-a.pt',
    ]);
  });

  it('não repete emails nem deixa espaços', () => {
    expect(
      absenceNoticeEmails([{ email: 'Dir@empresa-a.pt ' }, { email: 'dir@empresa-a.pt' }], GENERAL)
    ).toEqual(['dir@empresa-a.pt']);
  });

  it('sem ninguém configurado devolve vazio', () => {
    expect(absenceNoticeEmails(null, null)).toEqual([]);
  });
});
