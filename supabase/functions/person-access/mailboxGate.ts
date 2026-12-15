// Quem pode dar uma caixa de email partilhada a uma pessoa (Acessos da pessoa, no Workspace).
//
// Caixa da empresa da pessoa: sim (quem chega aqui já administra essa empresa).
// Caixa de outra empresa: só quem administra também essa empresa (pertença de admin, perfil da
// função ou super admin; rz_user_admins_company), a mesma regra do Admin → Acessos (mail-api).
// Caixa sem empresa: só o super admin (rz_is_super_admin_for).
// Tirar uma caixa não passa por aqui: o admin da pessoa pode sempre retirar acessos.

type RpcResult = { data: unknown; error: unknown };
export type GateRpc = (fn: string, args: Record<string, unknown>) => PromiseLike<RpcResult>;

/** Devolve uma verificação por empresa da caixa, com o resultado guardado por empresa. */
export const mailboxGate = (rpc: GateRpc, userId: string, personCompany: string) => {
  const cache = new Map<string | null, Promise<boolean>>();
  const check = async (company: string | null) => {
    if (company !== null && company === personCompany) return true;
    const { data, error } =
      company === null
        ? await rpc('rz_is_super_admin_for', { p_user: userId })
        : await rpc('rz_user_admins_company', { p_user: userId, p_company: company });
    if (error) throw error;
    return data === true;
  };
  return (company: string | null) => {
    let pending = cache.get(company);
    if (!pending) {
      pending = check(company);
      cache.set(company, pending);
    }
    return pending;
  };
};

export const mailboxDeniedMessage = (company: string | null) =>
  company === null
    ? 'Esta caixa não tem empresa. Só o Super Admin a pode dar.'
    : 'Esta caixa é de uma empresa que não administra. Peça a um administrador dessa empresa.';
