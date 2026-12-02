# Permissões por função

Pedido do Thiago (02/12/2026, mensagem 2061): as permissões do admin deixam de estar em grupos de
acesso e passam a estar em cada função (Configurações → Equipa). Todos os colaboradores têm uma
função; se a função tem permissões, a pessoa é administrador (com essas permissões); se não tem,
não é. Os grupos de acesso acabam. O Super Admin continua à parte (é a lista da plataforma,
`platform_admins`, gerida em Acessos), com acesso a todas as empresas. "Só o meu departamento"
fica para depois (o alcance continua como está).

## Como funciona por dentro

Cada função ganha um **perfil de permissões**: um `admin_groups` escondido, ligado à função. Assim
tudo o que já lê permissões (`get_admin_permissions`, `is_admin_account`, alcance, departamentos de
suporte dos tickets, troca admin/Workspace) continua a funcionar sem mudar.

## Servidor (Moe)

Migração `supabase/migrations/20261202120000_permissoes_por_funcao.sql`.

**Ajuste ao desenho (o que está no ar exige):** quem é admin pela função **não** passa a admin de
empresa (pertença `admin`) nem ganha o papel `admin` em `user_roles`:
- a pertença `admin` faz o `useAdminPermissions` dar acesso total à empresa e ignorar as
  permissões (é o que já acontece com quem foi feito admin pelo interruptor);
- o papel `admin` dá `rz_is_platform_staff`, que gere tabelas da plataforma (departamentos,
  funções, …).

O admin pela função entra no admin porque tem permissões (`checkAdminRole` já aceita
`get_admin_permissions`). Vê os dados da sua empresa porque `rz_admin_company_ids()` passa a
incluir a empresa das suas fichas.

1. `admin_groups.job_position_id uuid NULL UNIQUE REFERENCES job_positions(id) ON DELETE CASCADE`.
   Um grupo com `job_position_id` é o perfil da função: chama-se «Função: <nome>», acompanha o
   nome da função e não aparece como grupo.
2. `position_permission_group(_position_id uuid) RETURNS uuid`: só o super admin (senão `42501`
   «Só um super admin pode gerir as permissões das funções.»); `22023` «Função não encontrada.».
   Devolve o perfil da função e cria-o se faltar. O ecrã grava em `admin_group_permissions` e em
   `admin_group_support_departments` desse grupo, como faz hoje (as regras já deixam o super admin).
3. Sincronização por gatilhos, sem falhar a gravação da ficha:
   - os membros do perfil (`admin_group_members`) são as contas das fichas ativas com essa função
     (`rz_norm(employees.position)` = `rz_norm` do nome), **só enquanto o perfil tiver pelo menos
     uma permissão** (ver, editar ou executar). Sem permissões, fica sem membros e ninguém entra no
     admin por ele;
   - cria a linha em `profiles` se faltar;
   - dispara ao mudar uma ficha (`position`, `user_id`, `is_active`, `company_id`, criar ou
     apagar), o nome de uma função, as permissões do perfil e o `is_active` do grupo.
4. `rz_admin_company_ids()`: além do que já tinha, as empresas das fichas ativas do utilizador
   cuja função tem um perfil com permissões. Não muda `rz_my_admin_company_ids()` (acesso total no
   ecrã) nem `rz_is_company_admin` (ações sensíveis: administradores da empresa, partilhas).
5. `position_admin_summary()`, só super admin: `position_id`, `group_id`,
   `permission_count` e `member_count` por função com perfil.
6. Passagem dos grupos (decisões do Thiago, 02/12): as permissões e os departamentos de suporte
   do grupo «Chefe TVDE» são copiados para o perfil da função Diretor TVDE (fica com o Bruno Paulo, a
   Inês Ricardo e o Luiz Rezende). Os outros grupos não têm ninguém com ficha fora dos Super Admin:
   nada a copiar. Os grupos antigos ficam como estão (sem aba, não se editam). Quem foi feito admin
   pelo interruptor fica como está.
7. Sem permissões de módulo por empresa, como hoje: o `has_module_permission` (finanças mensais,
   ficheiros) vale para todas as empresas, igual aos grupos.

Reversão: `DROP` dos gatilhos e das funções novas, `rz_admin_company_ids` da versão anterior
(está no cabeçalho da migração) e `ALTER TABLE admin_groups DROP COLUMN job_position_id` (apaga os
perfis das funções em cascata).

## Ecrãs (Krusty)

- Configurações → Equipa: cada função tem «Permissões», que abre a grelha de módulos (ver/executar
  por funcionalidade, alcance, departamentos dos tickets) do perfil da função. A função mostra
  «Admin · N pessoas» quando tem permissões.
- Configurações → Grupos: sai.
- Ficha do colaborador → «Acesso de administrador»: deixa de ter interruptor; mostra se a pessoa é
  administrador pela função (e qual) ou porque a função não tem permissões, com ligação para
  Configurações → Equipa.
