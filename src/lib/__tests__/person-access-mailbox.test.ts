// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  mailboxDeniedMessage,
  mailboxGate,
} from '../../../supabase/functions/person-access/mailboxGate';

const USER = '00000000-0000-4000-8000-000000000001';
const PERSON_CO = '11111111-1111-4111-8111-111111111111';
const OTHER_CO = '22222222-2222-4222-8222-222222222222';
const THIRD_CO = '33333333-3333-4333-8333-333333333333';

/** RPC falsa: administra as empresas indicadas; super admin à parte. */
const fakeRpc = (opts: { admins?: string[]; superAdmin?: boolean; fail?: boolean }) =>
  vi.fn(async (fn: string, args: Record<string, unknown>) => {
    if (opts.fail) return { data: null, error: new Error('rpc') };
    if (fn === 'rz_is_super_admin_for') return { data: opts.superAdmin === true, error: null };
    if (fn === 'rz_user_admins_company')
      return {
        data: opts.superAdmin === true || (opts.admins ?? []).includes(args.p_company as string),
        error: null,
      };
    return { data: null, error: new Error(`rpc desconhecida ${fn}`) };
  });

describe('mailboxGate', () => {
  it('caixa da empresa da pessoa passa sem perguntar à base', async () => {
    const rpc = fakeRpc({});
    expect(await mailboxGate(rpc, USER, PERSON_CO)(PERSON_CO)).toBe(true);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('caixa de outra empresa: passa só a quem administra essa empresa', async () => {
    const rpc = fakeRpc({ admins: [OTHER_CO] });
    const gate = mailboxGate(rpc, USER, PERSON_CO);
    expect(await gate(OTHER_CO)).toBe(true);
    expect(await gate(THIRD_CO)).toBe(false);
    expect(rpc).toHaveBeenCalledWith('rz_user_admins_company', {
      p_user: USER,
      p_company: OTHER_CO,
    });
  });

  it('o super admin dá caixas de qualquer empresa', async () => {
    const gate = mailboxGate(fakeRpc({ superAdmin: true }), USER, PERSON_CO);
    expect(await gate(OTHER_CO)).toBe(true);
    expect(await gate(THIRD_CO)).toBe(true);
  });

  it('caixa sem empresa: só o super admin', async () => {
    expect(await mailboxGate(fakeRpc({ admins: [OTHER_CO] }), USER, PERSON_CO)(null)).toBe(false);
    expect(await mailboxGate(fakeRpc({ superAdmin: true }), USER, PERSON_CO)(null)).toBe(true);
  });

  it('pergunta uma só vez por empresa na mesma chamada', async () => {
    const rpc = fakeRpc({ admins: [OTHER_CO] });
    const gate = mailboxGate(rpc, USER, PERSON_CO);
    await Promise.all([gate(OTHER_CO), gate(OTHER_CO), gate(OTHER_CO)]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('erro na base não dá acesso: propaga o erro', async () => {
    await expect(mailboxGate(fakeRpc({ fail: true }), USER, PERSON_CO)(OTHER_CO)).rejects.toThrow(
      'rpc'
    );
  });
});

describe('mailboxDeniedMessage', () => {
  it('explica o motivo e o que fazer', () => {
    expect(mailboxDeniedMessage(null)).toMatch(/Super Admin/);
    expect(mailboxDeniedMessage(OTHER_CO)).toMatch(/administrador dessa empresa/);
  });
});
