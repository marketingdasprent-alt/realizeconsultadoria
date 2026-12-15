-- Ensaio do responsável por ticket. NÃO altera nada de forma permanente: cria dados sintéticos, testa as regras e
-- termina SEMPRE com RAISE EXCEPTION, o que anula a transação inteira. O relatório vem na mensagem do erro, entre
-- FP_BEGIN e FP_END. A mensagem vermelha é o relatório, não um erro.
--
-- ORDEM: correr DEPOIS da migração 20261215100000 (ou colar a migração antes deste bloco, no mesmo envio: assim
-- também se ensaia a própria migração sem a aplicar).
-- Cenário: empresa A (dona do ticket) e B. ada = admin de A; adb = admin de B; tm1 = equipa do departamento de
-- suporte (empresa A); tm2 = equipa mas só da empresa B; outs = colaborador de outro departamento (A); ow = dono do
-- ticket. Tudo sintético (@invalid.example, empresas ZZ).

DO $t$
DECLARE
  v_names text[] := ARRAY['ada','adb','tm1','tm2','outs','ow'];
  v_ids uuid[] := ARRAY[]::uuid[];
  v_k integer;
  ada uuid; adb uuid; tm1 uuid; tm2 uuid; outs uuid; ow uuid;
  kA uuid; kB uuid; sd uuid; tk uuid;
  v_nif text := 'ZZ' || substr(upper(md5(gen_random_uuid()::text)), 1, 8);
  v_defs text[];
  v_i integer;
  v_got text;
  v_rep text := '';
  v_pass integer := 0;
  v_fail integer := 0;
  v_parts text[];
  v_who uuid;
  v_role text;
  v_sql text;
  v_expect text;
  v_claims text;
  v_info text;
  v_msg text;
BEGIN
  -- informação sobre os dados reais que a cópia inicial da migração tocou (só leitura)
  SELECT 'tickets reais com responsável=' || count(*) FILTER (WHERE assignee_user_id IS NOT NULL)
         || ' sem responsável=' || count(*) FILTER (WHERE assignee_user_id IS NULL)
         || ' eventos de cópia (deve ser 0)=' || (SELECT count(*) FROM public.support_ticket_events)
    INTO v_info FROM public.support_tickets;
  v_rep := 'INFO  ' || v_info || E'\n';

  FOR v_k IN 1 .. array_length(v_names, 1) LOOP
    v_ids := v_ids || gen_random_uuid();
    INSERT INTO auth.users (id, instance_id, aud, role, email, created_at, updated_at)
    VALUES (v_ids[v_k], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'zz-tr-' || v_names[v_k] || '@invalid.example', now(), now());
  END LOOP;
  ada := v_ids[1]; adb := v_ids[2]; tm1 := v_ids[3]; tm2 := v_ids[4]; outs := v_ids[5]; ow := v_ids[6];

  INSERT INTO public.companies (name, nif, email) VALUES ('ZZ TR A', v_nif || 'A', 'a@invalid.example') RETURNING id INTO kA;
  INSERT INTO public.companies (name, nif, email) VALUES ('ZZ TR B', v_nif || 'B', 'b@invalid.example') RETURNING id INTO kB;
  INSERT INTO public.user_roles (user_id, role) VALUES (ada, 'admin'), (adb, 'admin');
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
  VALUES (kA, ada, 'admin', 'convite', 'ativo'), (kB, adb, 'admin', 'convite', 'ativo');

  INSERT INTO public.employees (company_id, user_id, name, email, department)
  VALUES (kA, tm1, 'ZZ Equipa Um', 'zz-tr-tm1-f@invalid.example', 'ZZ Dept'),
         (kB, tm2, 'ZZ Equipa Dois', 'zz-tr-tm2-f@invalid.example', 'ZZ Dept'),
         (kA, outs, 'ZZ Outro Dept', 'zz-tr-outs-f@invalid.example', 'ZZ Outro'),
         (kA, ow, 'ZZ Dono', 'zz-tr-ow-f@invalid.example', 'ZZ Outro');
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
  SELECT e.company_id, e.user_id, 'colaborador', 'convite', 'ativo' FROM public.employees e
   WHERE e.user_id IN (tm1, tm2, outs, ow)
     AND NOT EXISTS (SELECT 1 FROM public.company_memberships cm
                      WHERE cm.company_id = e.company_id AND cm.user_id = e.user_id);

  INSERT INTO public.support_departments (name) VALUES ('ZZ Suporte') RETURNING id INTO sd;
  INSERT INTO public.support_department_teams (support_department_id, department) VALUES (sd, 'ZZ Dept');
  INSERT INTO public.support_tickets (employee_id, company_id, department_id, subject, message)
  VALUES ((SELECT id FROM public.employees WHERE user_id = ow), kA, sd, 'ZZ ticket', 'ZZ mensagem')
  RETURNING id INTO tk;

  -- nome ~ quem ~ papel (authenticated|postgres) ~ SQL que devolve texto ~ esperado (valor ou SQLSTATE).
  -- Os casos correm por ordem e partilham estado (o ticket vai mudando de responsável).
  v_defs := ARRAY[
    'elegib admin da empresa A pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || ada || ''', ''' || tk || ''')::text~true',
    'elegib equipa do departamento pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || tm1 || ''', ''' || tk || ''')::text~true',
    'elegib equipa de outra empresa não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || tm2 || ''', ''' || tk || ''')::text~false',
    'elegib colaborador de outro departamento não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || outs || ''', ''' || tk || ''')::text~false',
    'elegib o dono do ticket não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || ow || ''', ''' || tk || ''')::text~false',
    'elegib admin de outra empresa não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || adb || ''', ''' || tk || ''')::text~false',
    'inicio ticket novo nasce sem responsável~ada~postgres~SELECT coalesce(assignee_user_id::text, ''null'') FROM public.support_tickets WHERE id = ''' || tk || '''~null',
    'auto fecha o ticket (resolvido) para o teste~ada~postgres~WITH u AS (UPDATE public.support_tickets SET status = ''resolved'' WHERE id = ''' || tk || ''' RETURNING 1) SELECT ''ok'' FROM u~ok',
    'auto resposta a ticket resolvido não atribui~tm1~authenticated~WITH i AS (INSERT INTO public.support_ticket_replies (ticket_id, user_id, sender_role, message) VALUES (''' || tk || ''', ''' || tm1 || ''', ''admin'', ''zz0'') RETURNING 1) SELECT ''ok'' FROM i~ok',
    'auto ticket resolvido continua sem responsável~ada~postgres~SELECT coalesce(assignee_user_id::text, ''null'') FROM public.support_tickets WHERE id = ''' || tk || '''~null',
    'auto reabre o ticket para o teste~ada~postgres~WITH u AS (UPDATE public.support_tickets SET status = ''open'' WHERE id = ''' || tk || ''' RETURNING 1) SELECT ''ok'' FROM u~ok',
    'auto equipa responde e fica responsável~tm1~authenticated~WITH i AS (INSERT INTO public.support_ticket_replies (ticket_id, user_id, sender_role, message) VALUES (''' || tk || ''', ''' || tm1 || ''', ''admin'', ''zz'') RETURNING 1) SELECT ''ok'' FROM i~ok',
    'auto responsável passou a ser quem respondeu~ada~postgres~SELECT (assignee_user_id = ''' || tm1 || ''')::text FROM public.support_tickets WHERE id = ''' || tk || '''~true',
    'auto segunda resposta de outro admin não muda~ada~authenticated~WITH i AS (INSERT INTO public.support_ticket_replies (ticket_id, user_id, sender_role, message) VALUES (''' || tk || ''', ''' || ada || ''', ''admin'', ''zz2'') RETURNING 1) SELECT ''ok'' FROM i~ok',
    'auto continua com o primeiro~ada~postgres~SELECT (assignee_user_id = ''' || tm1 || ''')::text FROM public.support_tickets WHERE id = ''' || tk || '''~true',
    'passar admin passa para si próprio~ada~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', ''' || ada || ''')) q~ok',
    'passar assigned_by é quem passou~ada~postgres~SELECT (assignee_user_id = ''' || ada || ''' AND assigned_by = ''' || ada || ''' AND assigned_at IS NOT NULL)::text FROM public.support_tickets WHERE id = ''' || tk || '''~true',
    'passar admin passa à equipa~ada~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', ''' || tm1 || ''')) q~ok',
    'aviso o novo responsável é notificado~ada~postgres~SELECT count(*)::text FROM public.user_notifications WHERE user_id = ''' || tm1 || ''' AND title = ''Ticket atribuído a si'' AND created_at >= now() - interval ''1 minute''~1',
    'recusa equipa não passa a quem não é elegível~tm1~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || outs || ''')::text~23514',
    'recusa equipa não passa ao dono~tm1~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || ow || ''')::text~23514',
    'recusa quem não trata o ticket não atribui~outs~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || tm1 || ''')::text~42501',
    'recusa o dono não atribui~ow~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || tm1 || ''')::text~42501',
    'recusa admin de outra empresa não atribui~adb~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || tm1 || ''')::text~42501',
    'rls o dono não altera o responsável por UPDATE~ow~authenticated~WITH u AS (UPDATE public.support_tickets SET assignee_user_id = ''' || ow || ''' WHERE id = ''' || tk || ''' RETURNING 1) SELECT count(*)::text FROM u~0',
    'rls equipa não escolhe inelegível por UPDATE direto~tm1~authenticated~WITH u AS (UPDATE public.support_tickets SET assignee_user_id = ''' || outs || ''' WHERE id = ''' || tk || ''' RETURNING 1) SELECT count(*)::text FROM u~23514',
    'rls equipa não escreve assigned_by à mão~tm1~authenticated~WITH u AS (UPDATE public.support_tickets SET assigned_by = ''' || ow || ''' WHERE id = ''' || tk || ''' RETURNING 1) SELECT count(*)::text FROM u~1',
    'rls assigned_by não mudou~ada~postgres~SELECT (assigned_by = ''' || ada || ''')::text FROM public.support_tickets WHERE id = ''' || tk || '''~true',
    'rls dono abre ticket com responsável: fica sem~ow~authenticated~WITH i AS (INSERT INTO public.support_tickets (employee_id, company_id, department_id, subject, message, assignee_user_id) VALUES ((SELECT id FROM public.employees WHERE user_id = ''' || ow || '''), ''' || kA || ''', ''' || sd || ''', ''ZZ x'', ''ZZ y'', ''' || ada || ''') RETURNING assignee_user_id) SELECT coalesce(assignee_user_id::text, ''null'') FROM i~null',
    'eventos equipa vê o histórico (3 atribuições)~tm1~authenticated~SELECT count(*)::text FROM public.support_ticket_events WHERE ticket_id = ''' || tk || '''~3',
    'eventos o dono vê as atribuições~ow~authenticated~SELECT count(*)::text FROM public.support_ticket_events WHERE ticket_id = ''' || tk || '''~3',
    'eventos quem não trata o ticket não vê~outs~authenticated~SELECT count(*)::text FROM public.support_ticket_events WHERE ticket_id = ''' || tk || '''~0',
    'eventos ninguém escreve diretamente~ada~authenticated~INSERT INTO public.support_ticket_events (ticket_id, type) VALUES (''' || tk || ''', ''assigned'')~42501',
    'lista candidatos: só elegíveis (admin A e equipa)~ada~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id IN (''' || ada || ''', ''' || tm1 || ''')~2',
    'lista candidatos: sem inelegíveis~ada~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id IN (''' || tm2 || ''', ''' || outs || ''', ''' || ow || ''', ''' || adb || ''')~0',
    'lista candidatos: o nome vem da ficha~ada~authenticated~SELECT name FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id = ''' || tm1 || '''~ZZ Equipa Um',
    'lista candidatos: carga do responsável~ada~authenticated~SELECT open_count::text FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id = ''' || tm1 || '''~1',
    'lista candidatos: quem não trata o ticket é recusado~outs~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk || ''')~42501',
    'pessoas o dono vê o nome de quem o atende~ow~authenticated~SELECT name FROM public.support_people(ARRAY[''' || tm1 || '''::uuid])~ZZ Equipa Um',
    'pessoas o dono não vê quem não o atende (outra empresa)~ow~authenticated~SELECT count(*)::text FROM public.support_people(ARRAY[''' || tm2 || '''::uuid])~0',
    'pessoas o dono não vê colega de outro departamento da mesma empresa~ow~authenticated~SELECT count(*)::text FROM public.support_people(ARRAY[''' || outs || '''::uuid])~0',
    'pessoas a equipa de suporte vê colegas da empresa~tm1~authenticated~SELECT name FROM public.support_people(ARRAY[''' || outs || '''::uuid])~ZZ Outro Dept',
    'pessoas o admin da empresa vê a equipa~ada~authenticated~SELECT name FROM public.support_people(ARRAY[''' || tm1 || '''::uuid])~ZZ Equipa Um',
    'retirar admin retira o responsável~ada~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', NULL)) q~ok',
    'retirar o ticket fica sem responsável e sem data~ada~postgres~SELECT (assignee_user_id IS NULL AND assigned_at IS NULL AND assigned_by IS NULL)::text FROM public.support_tickets WHERE id = ''' || tk || '''~true',
    'retirar fica registado~ada~postgres~SELECT count(*)::text FROM public.support_ticket_events WHERE ticket_id = ''' || tk || ''' AND type = ''unassigned''~1',
    'conta apagada ada passa o ticket à equipa~ada~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', ''' || tm1 || ''')) q~ok',
    'conta apagada tm1 passa o ticket ao admin~tm1~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', ''' || ada || ''')) q~ok',
    'conta apagada assigned_by antes~ada~postgres~SELECT (assignee_user_id = ''' || ada || ''' AND assigned_by = ''' || tm1 || ''')::text FROM public.support_tickets WHERE id = ''' || tk || '''~true',
    'conta apagada a ficha de quem passou sai primeiro (regra existente da ficha)~ada~postgres~WITH d AS (DELETE FROM public.employees WHERE user_id = ''' || tm1 || ''' RETURNING 1) SELECT count(*)::text FROM d~1',
    'conta apagada quem passou pode ser apagado sem erro~ada~postgres~WITH d AS (DELETE FROM auth.users WHERE id = ''' || tm1 || ''' RETURNING 1) SELECT ''ok'' FROM d~ok',
    'conta apagada assigned_by fica nulo e o responsável mantém-se~ada~postgres~SELECT (assignee_user_id = ''' || ada || ''' AND assigned_by IS NULL)::text FROM public.support_tickets WHERE id = ''' || tk || '''~true'
  ];

  FOR v_i IN 1 .. array_length(v_defs, 1) LOOP
    v_parts := string_to_array(v_defs[v_i], '~');
    v_role := v_parts[3];
    v_sql := v_parts[4];
    v_expect := v_parts[5];
    v_who := CASE v_parts[2]
      WHEN 'ada' THEN ada WHEN 'adb' THEN adb WHEN 'tm1' THEN tm1 WHEN 'tm2' THEN tm2
      WHEN 'outs' THEN outs WHEN 'ow' THEN ow END;
    v_claims := '{"sub":"' || v_who::text || '","role":"authenticated","amr":[{"method":"password","timestamp":'
                || extract(epoch FROM now())::bigint::text || '}]}';
    PERFORM set_config('request.jwt.claim.sub', v_who::text, true);
    PERFORM set_config('request.jwt.claims', v_claims, true);
    v_got := NULL; v_msg := NULL;
    BEGIN
      IF v_role = 'authenticated' THEN EXECUTE 'SET LOCAL ROLE authenticated'; END IF;
      EXECUTE v_sql INTO v_got;
      EXECUTE 'RESET ROLE';
    EXCEPTION WHEN OTHERS THEN
      v_got := SQLSTATE; v_msg := SQLERRM;
      EXECUTE 'RESET ROLE';
    END;
    IF v_got = v_expect THEN
      v_pass := v_pass + 1;
      v_rep := v_rep || 'OK    ' || v_i || ' ' || v_parts[1] || E'\n';
    ELSE
      v_fail := v_fail + 1;
      v_rep := v_rep || 'FALHA ' || v_i || ' ' || v_parts[1] || ' esperado=' || v_expect || ' obtido=' || coalesce(v_got, 'null') || coalesce(' (' || v_msg || ')', '') || E'\n';
    END IF;
  END LOOP;

  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{}', true);
  RAISE EXCEPTION 'FP_BEGIN%FP_END', E'\n' || v_rep || 'TOTAL ok=' || v_pass || ' falhas=' || v_fail || E'\n';
END
$t$;
