# Departamentos com as suas funções

Pedido do Thiago (02/12/2026): em Configurações → Equipa, as funções deixam de ser uma lista
solta ao lado dos departamentos. Cria-se o departamento e, dentro dele, as funções. É a base da
hierarquia (chefe de departamento, equipa).

Regra: **cada função pertence a um só departamento** e os nomes das funções continuam únicos
(a ficha do colaborador guarda o nome em texto em `employees.position`, e mudar o nome de uma
função muda-o nas fichas; com nomes repetidos isso misturava departamentos). Funções com o mesmo
papel em departamentos diferentes levam o departamento no nome (ex.: «Diretor TVDE»,
«Chefe de Oficina»), como já acontece hoje.

## Servidor (Moe)

Migração nova:

- `job_positions.department_id uuid NULL REFERENCES departments(id) ON DELETE RESTRICT`, com
  índice. Nulo = «Sem departamento» (só para as funções antigas que ainda não foram arrumadas;
  as novas criam-se sempre dentro de um departamento, o ecrã obriga).
- Apagar um departamento que ainda tem funções falha com `23503` (o ecrã diz «Este departamento
  ainda tem funções. Mova-as ou apague-as primeiro.»).
- Arrumação inicial das funções que já existem: cada função fica no departamento mais comum entre
  os colaboradores que a têm na ficha (`employees.position` / `employees.department`, comparando
  com `rz_norm`). Sem colaboradores, ou empate, fica nula. Na resposta, a lista de como ficou
  cada função (função → departamento ou «sem departamento»), para o Thiago rever.
  Contam fichas ativas e inativas; fichas com um departamento que não existe em `departments`
  não contam. Só arruma funções ainda sem departamento (correr de novo não muda nada).
  Ficheiro: `supabase/migrations/20261202100000_funcoes_por_departamento.sql`.
- As regras de acesso (RLS) ficam como estão: todos leem; gere quem já gere hoje.
- Não muda nada em `employees` nem nos gatilhos de mudar o nome.

## Ecrãs (Krusty)

- Configurações → Equipa: uma só lista de departamentos. Cada departamento abre e mostra as suas
  funções, com «Nova função» dentro dele, mudar o nome, mudar de departamento e apagar. Em baixo,
  «Sem departamento» com as funções por arrumar (só aparece se houver), cada uma com a escolha
  do departamento.
- Ficha do colaborador: escolhe-se primeiro o departamento; a lista de funções mostra só as desse
  departamento (e as «sem departamento»). Se o departamento mudar e a função escolhida não for
  dele, a função fica vazia para escolher de novo.
