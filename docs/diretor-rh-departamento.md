# O diretor do departamento é o RH do departamento

Pedido do João (28/12/2026): a coroa do organograma diz quem é o RH de cada departamento. Um
departamento sem diretor fica com o RH de hoje.

## Regra

- **Diretor** = quem o organograma mostra com coroa: ficha ativa, com conta, cuja função (principal ou
  adicional) tem um perfil de permissões ativo. Vem de `rz_department_leads_all()`, a mesma função que
  o organograma usa, por isso os dois nunca discordam.
- **Quem está a cargo** = todos os colaboradores do departamento da função, em qualquer empresa do
  **mesmo grupo** (`rz_led_employee_ids()`). A própria pessoa não conta. Dois diretores no mesmo
  departamento: os dois decidem.
- **O que pode fazer** = só o que o perfil da função dá (`rz_led_ids_if(módulo, permissão, tópico)`):
  ver e editar a ficha, pedidos de ausência, saldo de férias, ponto. Mudar o perfil muda o alcance.
- **O próprio pedido** é decidido por outra pessoa (outro diretor do departamento ou o RH de hoje). O
  gatilho `rz_block_own_absence_decision` recusa-o na base; quem administra a empresa fica de fora.
- **Aviso por email** de um pedido novo: vai para os diretores do departamento
  (`absence_notice_recipients`). Sem diretor, ou se quem pede é o diretor, vai para a lista de sempre.

Mudar de diretor é mudar a função na ficha: não há listas para manter.

- **Na ficha** o diretor altera os dados da pessoa. Conta, email, empresa, departamento, função,
  responsável, estado e PRIMAVERA só quem administra a empresa (`rz_employees_director_columns_guard`).
  Uma coluna nova em `employees` fica fechada ao diretor até entrar na lista desse gatilho.

## O que não muda

- Contratos, finanças e restantes anexos de pessoas de outra empresa continuam fechados ao diretor.
- Criar ou apagar fichas, repor palavras-passe e mudar emails de conta continuam com quem administra
  a empresa.
- Os lembretes de medicina no trabalho continuam a ir para a lista geral.

## Ficheiros

- Migração: `supabase/migrations/20261228100000_diretor_rh_departamento.sql`
- Reversão: `supabase/rollbacks/20261228100000_diretor_rh_departamento_rollback.sql`
- Ensaio (corre numa transação que se desfaz): `supabase/tests/diretor_rh_departamento_ensaio.sql`
- Ordem de publicação: migração, função `send-absence-notification`, ecrãs. A função e os ecrãs
  funcionam sem a migração (usam a lista de sempre).
