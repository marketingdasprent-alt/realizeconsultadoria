# Funções adicionais na ficha

Pedido do Thiago (03/12/2026, mensagens 2576 e 2593): a Inês passa a ser Diretor de Frota junto
com Diretor TVDE. Uma ficha continua com uma função principal (`employees.position`) e um
departamento, e passa a poder ter **funções adicionais**.

Efeito de uma função adicional, igual ao da principal:
- a pessoa recebe as permissões da função (entra no perfil da função, se a «Permissão de admin»
  estiver ligada e houver permissões);
- as empresas que a função dá (alcance) contam para ela;
- com alcance «A minha equipa», a equipa passa a incluir os colegas do **departamento da função
  adicional** (`job_positions.department_id`), na mesma empresa da ficha.

## Servidor (Moe)

Migração `supabase/migrations/20261203160000_funcoes_adicionais.sql`.

Tabela `employee_extra_positions`:

| Coluna | Tipo |
| --- | --- |
| `employee_id` | uuid → `employees`, apaga em cascata |
| `position_id` | uuid → `job_positions`, apaga em cascata |
| `created_at` | timestamptz |
| `created_by` | uuid (quem acrescentou) |

- Chave primária `(employee_id, position_id)`: repetido dá `23505`.
- Ler: quem vê a ficha (a regra de `employees` decide). Escrever: só o super admin (como dar ou
  tirar uma função com permissão de admin). Senão `42501`.
- A função adicional igual à principal não faz mal (não duplica nada).

Mudanças:
- `rz_position_group_sync(p_position)`: membros = fichas ativas com a função como principal **ou**
  adicional.
- Gatilho em `employee_extra_positions` (criar/apagar) volta a sincronizar o perfil da função.
- `rz_my_position_admin_company_ids()`: conta os perfis das funções principal e adicionais.
- `rz_my_team_employee_ids()`: junta os colegas dos departamentos das funções adicionais.

Exemplo real: a Inês (Realize, TVDE) com Diretor de Frota adicional passa a ter como equipa os 6
da TVDE e os 5 da Frota (Arthur Lopes Muralli, Johnathan Lima, David Coteiro Junior, Renan
Cascalho, Thiago Quesada Fernandes).

## Ecrãs (Krusty)

- Ficha do colaborador, junto da Função: «Funções adicionais», lista com as funções escolhidas
  (nome e departamento) e «Acrescentar função» / remover. Só super admin edita; os outros só veem.
- Gravar: `insert` / `delete` em `employee_extra_positions` com `employee_id`, `position_id`.
- O contador «Admin · N pessoas» e a lista de pessoas de uma função passam a contar também quem a
  tem como adicional (o `member_count` do `position_admin_summary` já conta, porque vem dos
  membros do perfil).

## Reversão

`DROP TABLE employee_extra_positions` e repor as três funções da versão anterior
(`20261203140000`/`20261203150000`/`20261202120000`, cabeçalho da migração).
