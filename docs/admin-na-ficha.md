# Tornar um colaborador administrador pela ficha

Pedido do Thiago (30/11/2026): em vez de criar uma conta de admin à parte (outro email e outra
palavra-passe) e ligá-la à ficha, o super admin marca "É administrador" na ficha do colaborador e
escolhe os grupos de acesso. A pessoa continua com o mesmo login: no Workspace entra como
colaborador e passa para o admin pelo botão do topo (o `account_switch_target` já aceita a própria
conta quando `is_admin_account` é verdadeiro).

A conta do colaborador fica com os dois papéis em `user_roles` (`employee` e `admin`, a tabela já
tem `UNIQUE(user_id, role)`) e entra nos grupos escolhidos em `admin_group_members`. O papel
`admin` dá a entrada no admin (`is_admin_account`, `checkAdminRole`). O acesso aos dados vem da
pertença `admin` ativa em `company_memberships`: no ar, nenhuma regra (RLS) usa já `has_role(..., 'admin')`;
as regras usam `rz_admin_company_ids()` / `rz_is_company_admin()`.

## Servidor (Moe)

Migração nova com a função:

```sql
set_employee_admin(_employee_id uuid, _group_ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
```

Ficheiro: `supabase/migrations/20261130100000_admin_na_ficha.sql`. Ensaio (corre e anula tudo):
`supabase/tests/admin_na_ficha_ensaio.sql`, depois da migração.

Os erros vêm com a mensagem em português no `message` do erro do Postgres (o `error.message` do
Supabase), e o código em `code`.

- Só um super admin: `is_super_admin_member(auth.uid())`, senão
  ERRCODE `42501`, mensagem `Só um super admin pode dar ou tirar acesso de administrador.`
- A ficha existe, senão `22023`, `Colaborador não encontrado.`
- A ficha tem conta (`employees.user_id` não nulo), senão `22023`,
  `Este colaborador ainda não tem conta na app.`
- A ficha não tem conta de admin à parte ligada (`admin_user_id` nulo), senão `22023`,
  `Este colaborador já tem uma conta de administrador ligada. Desligue-a primeiro.`
- Não mexe no próprio acesso: se `employees.user_id` está em `rz_identity_ids(auth.uid())`,
  `22023`, `Não pode alterar o seu próprio acesso de administrador.`
- Todos os grupos existem e estão ativos (repetidos ignoram-se; um nulo na lista é inválido), senão
  `22023`, `Grupo de acesso inválido.`
- Só ao dar: a ficha está ativa, senão `22023`,
  `Este colaborador está inativo. Ative a ficha antes de lhe dar acesso de administrador.`
- Só ao dar: a pessoa não administra já outra empresa (regra "um admin, uma empresa" do gatilho
  `company_memberships_one_admin`; não vale para super admins), senão `22023`,
  `Esta pessoa já administra outra empresa. Um administrador só gere uma empresa.`
- `_group_ids` com grupos (numa só transação):
  - `user_roles (user_id, 'admin')` com `ON CONFLICT DO NOTHING`; o papel `employee` fica;
  - `admin_group_members` da conta fica igual à lista: apaga os que saíram, junta os novos;
  - cria a linha em `profiles` se faltar (nome e email da ficha), para aparecer em
    Definições → Acessos e em Grupos;
  - pertença `admin` ativa na empresa da ficha (`company_memberships`, uma por empresa e conta):
    a pertença de colaborador que já existe passa a `admin`, como o `rz_admin_company_ids`
    exige e como fazem `invite-admin` e `rz_add_company_admin` no ar. Não há gatilho em
    `user_roles` nem em `admin_group_members`;
  - registo em `cross_company_audit` (`company_admin`), como o `rz_add_company_admin`.
- `_group_ids` vazio ou nulo: tira o papel `admin` e todas as linhas de `admin_group_members` da
  conta, e a pertença `admin` volta a `colaborador` (`ativo`, ou `suspenso` com a ficha inativa),
  como o `rz_remove_company_admin`. O `remove-admin` no ar só apaga o papel em `user_roles` e não
  mexe na pertença; aqui desfaz-se também, senão a pessoa continuava a gerir a empresa. O papel
  `employee` e a linha de `profiles` ficam. Sem acesso para tirar, não dá erro.
  - Se for o último administrador ativo da empresa: `55000`,
    `Não pode retirar o último administrador da empresa. Dê acesso a outro administrador primeiro.`
  - Se a pessoa já for colaborador ativo noutra empresa: `22023`,
    `Esta pessoa já é colaborador ativo noutra empresa. Mova-a ou desative a outra ficha.`
- `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated`.

Ler o estado não precisa de função nova: o super admin já lê `user_roles`, `admin_groups` e
`admin_group_members` pelas regras atuais.

## Ecrãs (Krusty)

- Ficha do colaborador → cartão "Acesso de administrador" (só super admins), no lugar do cartão
  "Conta de administrador":
  - sem conta na app: aviso e nada para marcar;
  - com conta de admin à parte ligada: mostra-a com "Desligar", como hoje;
  - senão: interruptor "É administrador" e a escolha dos grupos de acesso (pelo menos um), botão
    Guardar; a própria ficha de quem está a ver fica só de leitura;
  - a ligação a uma conta de admin à parte continua disponível, em "Já tem outra conta de admin?".
- O papel na entrada passa a aceitar contas com os dois papéis: no admin vale `admin`, no
  Workspace vale `employee` (`accessService.getUserRole` e `checkAdminRole` deixam de usar
  `maybeSingle` em `user_roles`).
