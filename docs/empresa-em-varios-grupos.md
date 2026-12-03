# Uma empresa em vários grupos de empresas

Pedido do Thiago (03/12/2026, mensagem 2292): uma empresa tem de poder estar em 2 (ou mais)
grupos de empresas ao mesmo tempo (Partilhas → Grupos de empresas).

## Servidor (Moe)

Migração `supabase/migrations/20261203130000_empresa_em_varios_grupos.sql`:

1. `rz_group_check_companies` deixa de recusar «A empresa X já pertence a um grupo.». Continua a
   recusar empresa inexistente e empresa inativa. A tabela `company_group_members` já aceitava
   (chave `(group_id, company_id)`).
2. Partilhas ao sair de um grupo: quando uma empresa sai de um grupo (Editar membros) ou o grupo é
   dissolvido, só se revogam as partilhas entre empresas que **deixam de estar juntas em qualquer
   grupo**. Se continuam juntas noutro grupo, as partilhas ficam.
   (`rz_group_revoke_between` ganha o argumento `p_group`, o grupo que está a mudar.)
3. «Sair do grupo» feito pelo admin da empresa (`rz_leave_group`) continua a sair de **todos** os
   grupos da empresa, como hoje.
4. Revisto no ar (03/12), já trata vários grupos, sem mudança:
   - `rz_group_peer_companies`, `rz_feed_peer_companies`, `rz_my_group_ids`, `rz_my_scope`, e
     através delas o Feed partilhado (`feed_can_read`, `feed_can_read_row`, `feed_list_posts`) e o
     diretório/organograma do grupo: somam as empresas de **todos** os grupos da empresa (cada grupo
     com as suas capacidades, `default_capabilities`);
   - `rz_my_companies.is_group_member`: verdadeiro se a empresa está em pelo menos um grupo;
   - `rz_set_shares`: só verifica se as duas empresas têm algum grupo em comum;
   - alcance «O grupo todo» das funções (`rz_my_position_admin_company_ids`): junta as empresas de
     todos os grupos da empresa da ficha.
5. Pedidos de adesão (`company_join_requests`, `rz_approve_share`): sem mudança de código. Ao
   aprovar um pedido entre duas empresas **sem grupo em comum**, a que pediu entra no grupo **mais
   antigo** da outra (por `joined_at`); se a outra não tiver grupo, a outra entra no grupo mais
   antigo da que pediu; se nenhuma tiver, cria-se um grupo novo. Antes isto era «o grupo» delas;
   agora, com várias, é o mais antigo. A resposta continua a trazer `group_id` (esse grupo).

## O que muda para as telas

Nenhum campo novo nem removido. Muda só a contagem de linhas:
- `rz_list_groups()` (super admin, a fonte das linhas `GroupOverviewRow`): a mesma empresa pode
  aparecer em **várias linhas**, uma por grupo. Agrupar sempre por `group_id`.
- `rz_list_group(p_company)`: devolve as empresas de **todos** os grupos da empresa, com
  `group_id` em cada linha (a própria empresa aparece uma vez por grupo, `is_me = true`). Agrupar
  por `group_id`; não assumir que há um só.
- No ecrã: o mapa empresa → grupo em `lib/sharing.ts` (`groupOf`, «Já pertence ao grupo X»)
  deixa de fazer sentido; a escolha de empresas de um grupo não deve bloquear quem já está noutro.
  Os testes que esperam «A empresa X já pertence a um grupo.» (`AllGroupsPanel.test.tsx`,
  `sharingService.test.ts`) deixam de ter esse caso.
- «Sair do grupo» do admin da empresa (`rz_leave_group`) sai de todos os grupos de uma vez. Se o
  ecrã mostrar vários grupos, o texto do botão deve dizer isso.

## Riscos

- Uma empresa em dois grupos com capacidades diferentes vê, por cada grupo, o que esse grupo dá:
  pode passar a ver o Feed ou o diretório de mais empresas do que antes (é o efeito pedido).
- Pedidos de adesão juntam ao grupo mais antigo, que pode não ser o que o Thiago esperava; o super
  admin corrige em Editar membros.
- Revogação ao sair: só cai a partilha entre empresas que deixam de ter **qualquer** grupo em
  comum. Uma partilha feita à mão entre duas empresas que continuam juntas noutro grupo fica.

Reversão: recriar `rz_group_check_companies`, `rz_set_group_members`, `rz_dissolve_group` e
`rz_group_revoke_between` (4 argumentos) da versão em produção antes desta migração (cópia no
cabeçalho da migração).

## Ecrãs (Krusty)

- Partilhas → Grupos de empresas: a escolha de empresas de um grupo deixa de esconder ou desativar
  as que já estão noutro grupo (se o fizer), e pode mostrar «também em: Grupo X».
