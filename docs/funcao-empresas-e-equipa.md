# Função: empresas que acede e «Só a minha equipa» em todos os módulos

Pedido do Thiago (02/12/2026, mensagem 2160), a seguir às permissões por função
(docs/permissoes-por-funcao.md).

1. O alcance «Todos / Só a minha equipa» passa a existir em todos os módulos com dados de
   pessoas, não só em Colaboradores.
2. Em cada função escolhem-se as empresas a que dá acesso: empresas soltas e/ou grupos de
   empresas (os de Partilhas → Grupos de empresas).

## 1. «Só a minha equipa» (Krusty, só ecrãs)

A coluna `admin_group_permissions.scope` já aceita `team` em qualquer módulo; só o ecrã a
ignorava fora de Colaboradores (`SCOPABLE_MODULES`). Passa a valer em: Colaboradores, Acessos,
Pedidos, Ponto, Calendário e Suporte. Cada página filtra pelos colaboradores da equipa
(`teamEmployeeIds`, cadeia do responsável direto, como hoje em Colaboradores). Nos módulos sem dados
de pessoas (Dashboard, Empresas, Partilhas, Configurações, Jurídico, Marketing) não há alcance.
O limite é aplicado nos ecrãs, como já foi decidido para Colaboradores (o Thiago dispensou o
bloqueio na base, mensagem 1312).

## 2. Empresas da função (Moe servidor, Krusty ecrãs)

### Servidor (Moe)

- Tabelas do perfil da função (o `admin_groups` com `job_position_id`):
  - `admin_group_companies (group_id, company_id)`;
  - `admin_group_company_groups (group_id, company_group_id)` (grupo de empresas: vale para as
    empresas que o grupo tiver em cada momento).
  - Escrita e leitura só super admin, como as permissões.
- Sem nenhuma linha nas duas: como hoje, só a empresa da ficha de cada pessoa.
- Com linhas: quem tem a função administra (com as permissões da função) as empresas escolhidas
  mais as dos grupos escolhidos, e não a da ficha se não estiver na escolha.
  `rz_admin_company_ids()` passa a seguir isto.
- Nomes finais (migração `supabase/migrations/20261203110000_funcao_empresas.sql`):
  - `admin_group_companies (group_id → admin_groups, company_id → companies, created_at)`,
    chave primária `(group_id, company_id)`;
  - `admin_group_company_groups (group_id → admin_groups, company_group_id → company_groups,
    created_at)`, chave primária `(group_id, company_group_id)`;
  - os grupos de empresas são `company_groups`, e as empresas de cada um vêm de
    `company_group_members` com `status = 'ativo'` (se uma empresa sair do grupo, o acesso
    acompanha);
  - apagar a função, o grupo de empresas ou a empresa apaga as linhas em cascata. Uma linha
    repetida dá `23505`. O ecrã grava apagando e inserindo de novo, como as permissões.
- Quem faz a regra é `rz_my_position_admin_company_ids()`, que o `rz_admin_company_ids()` já
  usa. O `rz_my_admin_company_ids()` (acesso total) e o `rz_is_company_admin` não mudam.
- `position_admin_summary()` ganha `company_count` e `company_group_count`.
- Ler as empresas e os grupos para escolher: `companies` e `company_groups`, que o super admin já lê.

### Ecrãs (Krusty)

- Na janela «Permissões» da função, secção «Empresas»: «Só a empresa da ficha de cada pessoa»
  (padrão) ou escolher empresas e grupos de empresas (caixas de seleção, com pesquisa).

## 3. Alcance da «Permissão de admin» (pedido do Thiago, mensagem 2232)

Ao ligar a «Permissão de admin» da função escolhe-se o alcance (um só):

| Alcance | Que dados vê quem tem a função |
| --- | --- |
| `team` — A minha equipa | Só os colaboradores abaixo dela (responsável direto), na empresa da ficha. Todas as permissões da função ficam com `scope = 'team'`. |
| `company` — A empresa toda (padrão) | A empresa da ficha. |
| `group` — O grupo todo | Todas as empresas dos grupos de empresas a que a empresa da ficha pertence (`company_group_members` ativos). |
| `custom` — Empresas escolhidas | As empresas e os grupos escolhidos (secção 2). |
| `all` — Tudo | Todas as empresas. O ecrã marca todos os módulos na grelha. **Não** é Super Admin (ver abaixo). |

### Servidor (Moe)

- `admin_groups.admin_scope text NOT NULL DEFAULT 'company' CHECK (admin_scope IN
  ('team','company','group','custom','all'))`, só nos perfis de função.
- `rz_my_position_admin_company_ids()` segue o alcance (`team` e `company`: empresa da ficha;
  `group`: empresas dos grupos da empresa da ficha; `custom`: secção 2; `all`: todas).
- `all` **não** conta como Super Admin (decisão de segurança do Moe): o `rz_is_super_admin()` abre
  as senhas de acesso, criar e apagar empresas, gerir funções e permissões e mais de 20 regras,
  sem o código de dois passos da lista `platform_admins`; e quem pudesse editar fichas ficava
  Super Admin ao pôr-se nessa função. Em vez disso, `all` = dados de todas as empresas, e o que
  faz é a grelha (o ecrã marca tudo). Super Admin de verdade continua a ser a lista de Acessos.
- `custom`: só aqui contam as escolhas da secção 2. Em `team`, `company` e `group` as
  escolhas ficam gravadas mas não contam.
- `group`: as empresas ativas dos grupos da empresa da ficha, e a própria empresa da ficha.
- Trava nova: pôr ou tirar numa ficha (`employees.position`) uma função com «Permissão de admin»
  ligada e com permissões só o super admin pode, senão `42501` «Só um super admin pode dar ou
  tirar uma função com permissão de admin.». Mudar o nome da função também passa por aqui.
- Migração: `supabase/migrations/20261203120000_alcance_admin_funcao.sql`.
- `position_admin_summary()` devolve também `admin_scope`.

### Ecrãs (Krusty)

- Debaixo do interruptor «Permissão de admin», ligado: escolha do alcance com as 5 opções. A secção
  «Empresas» passa a ser a opção «Empresas escolhidas». «A minha equipa» põe todas as permissões
  da função com alcance «Só a minha equipa».
