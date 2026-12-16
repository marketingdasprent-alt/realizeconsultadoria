-- Ensaio dos membros de departamento de suporte. NÃO altera nada de forma permanente: cria dados sintéticos, testa as
-- regras e termina SEMPRE com RAISE EXCEPTION, o que anula a transação inteira. O relatório vem na mensagem do erro,
-- entre FP_BEGIN e FP_END. A mensagem vermelha é o relatório, não um erro.
--
-- ORDEM: correr DEPOIS das migrações 20261215100000 e 20261215150000 (ou colar a migração antes deste bloco, no
-- mesmo envio: assim também se ensaia a própria migração sem a aplicar).
-- Cenário: empresas A (dona do ticket) e B. ada = admin de A; adb = admin de B; mem1 = "Juliana": colaboradora de A,
-- de um departamento da ficha SEM ligação ao suporte, mas membro do departamento de suporte sd; mem2 = membro de sd
-- mas só colaborador da empresa B; mof = membro de OUTRO departamento de suporte (sd2); tm1 = equipa de sd só pelo
-- departamento da ficha; outs = colaborador de A sem ligação; ow = dono do ticket. sd3 = departamento sem equipa.
-- Tudo sintético (@invalid.example, empresas ZZ).

DO $t$
DECLARE
  v_names text[] := ARRAY['ada','adb','mem1','mem2','mof','tm1','outs','ow','dl','cad'];
  v_ids uuid[] := ARRAY[]::uuid[];
  v_k integer;
  ada uuid; adb uuid; mem1 uuid; mem2 uuid; mof uuid; tm1 uuid; outs uuid; ow uuid; dl uuid; cad uuid;
  kA uuid; kB uuid; sd uuid; sd2 uuid; sd3 uuid; sd4 uuid; tk uuid; tk3 uuid; tk4 uuid;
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
  v_msg text;
BEGIN
  FOR v_k IN 1 .. array_length(v_names, 1) LOOP
    v_ids := v_ids || gen_random_uuid();
    INSERT INTO auth.users (id, instance_id, aud, role, email, created_at, updated_at)
    VALUES (v_ids[v_k], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'zz-mb-' || v_names[v_k] || '@invalid.example', now(), now());
  END LOOP;
  ada := v_ids[1]; adb := v_ids[2]; mem1 := v_ids[3]; mem2 := v_ids[4]; mof := v_ids[5];
  tm1 := v_ids[6]; outs := v_ids[7]; ow := v_ids[8]; dl := v_ids[9]; cad := v_ids[10];

  INSERT INTO public.companies (name, nif, email) VALUES ('ZZ MB A', v_nif || 'A', 'a@invalid.example') RETURNING id INTO kA;
  INSERT INTO public.companies (name, nif, email) VALUES ('ZZ MB B', v_nif || 'B', 'b@invalid.example') RETURNING id INTO kB;
  INSERT INTO public.user_roles (user_id, role) VALUES (ada, 'admin'), (adb, 'admin');
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
  VALUES (kA, ada, 'admin', 'convite', 'ativo'), (kB, adb, 'admin', 'convite', 'ativo'),
         (kB, cad, 'admin', 'convite', 'ativo');  -- cad: admin só da empresa B, sem papel global

  INSERT INTO public.employees (company_id, user_id, name, email, department)
  VALUES (kA, mem1, 'ZZ Juliana', 'zz-mb-mem1-f@invalid.example', 'ZZ Livre'),
         (kB, mem2, 'ZZ Membro B', 'zz-mb-mem2-f@invalid.example', 'ZZ Livre'),
         (kA, mof, 'ZZ Membro Outro', 'zz-mb-mof-f@invalid.example', 'ZZ Livre'),
         (kA, tm1, 'ZZ Equipa Ficha', 'zz-mb-tm1-f@invalid.example', 'ZZ Dept'),
         (kA, outs, 'ZZ Sem Ligacao', 'zz-mb-outs-f@invalid.example', 'ZZ Livre'),
         (kA, ow, 'ZZ Dono', 'zz-mb-ow-f@invalid.example', 'ZZ Livre');
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
  SELECT e.company_id, e.user_id, 'colaborador', 'convite', 'ativo' FROM public.employees e
   WHERE e.user_id IN (mem1, mem2, mof, tm1, outs, ow)
     AND NOT EXISTS (SELECT 1 FROM public.company_memberships cm
                      WHERE cm.company_id = e.company_id AND cm.user_id = e.user_id);

  INSERT INTO public.support_departments (name) VALUES ('ZZ Suporte') RETURNING id INTO sd;
  INSERT INTO public.support_departments (name) VALUES ('ZZ Suporte Dois') RETURNING id INTO sd2;
  INSERT INTO public.support_departments (name) VALUES ('ZZ Suporte Sem Equipa') RETURNING id INTO sd3;
  INSERT INTO public.support_department_teams (support_department_id, department) VALUES (sd, 'ZZ Dept');
  INSERT INTO public.support_department_members (support_department_id, user_id, created_by)
  VALUES (sd, mem1, ada), (sd, mem2, ada), (sd2, mof, ada), (sd2, dl, ada);
  -- sd4: a única equipa é alguém só da empresa B; nos tickets da empresa A ninguém da equipa é elegível.
  INSERT INTO public.support_departments (name) VALUES ('ZZ Suporte Sem Elegiveis') RETURNING id INTO sd4;
  INSERT INTO public.support_department_members (support_department_id, user_id, created_by) VALUES (sd4, mem2, ada);

  INSERT INTO public.support_tickets (employee_id, company_id, department_id, subject, message)
  VALUES ((SELECT id FROM public.employees WHERE user_id = ow), kA, sd, 'ZZ ticket', 'ZZ mensagem')
  RETURNING id INTO tk;
  INSERT INTO public.support_tickets (employee_id, company_id, department_id, subject, message)
  VALUES ((SELECT id FROM public.employees WHERE user_id = ow), kA, sd3, 'ZZ ticket sem equipa', 'ZZ mensagem')
  RETURNING id INTO tk3;
  INSERT INTO public.support_tickets (employee_id, company_id, department_id, subject, message)
  VALUES ((SELECT id FROM public.employees WHERE user_id = ow), kA, sd4, 'ZZ ticket sem elegiveis', 'ZZ mensagem')
  RETURNING id INTO tk4;

  -- nome ~ quem ~ papel (authenticated|postgres) ~ SQL que devolve texto ~ esperado (valor ou SQLSTATE).
  -- Os casos correm por ordem e partilham estado (o ticket vai mudando de responsável).
  v_defs := ARRAY[
    'elegib membro da empresa do ticket pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || mem1 || ''', ''' || tk || ''')::text~true',
    'elegib membro que só é da empresa B não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || mem2 || ''', ''' || tk || ''')::text~false',
    'elegib membro de outro departamento não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || mof || ''', ''' || tk || ''')::text~false',
    'elegib equipa pela ficha continua a poder~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || tm1 || ''', ''' || tk || ''')::text~true',
    'elegib colaborador sem ligação não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || outs || ''', ''' || tk || ''')::text~false',
    'elegib o dono do ticket não pode~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || ow || ''', ''' || tk || ''')::text~false',
    'desk membro atende o departamento~mem1~authenticated~SELECT count(*)::text FROM public.rz_support_desk_departments() d WHERE d = ''' || sd || '''~1',
    'desk membro não atende o outro departamento~mem1~authenticated~SELECT count(*)::text FROM public.rz_support_desk_departments() d WHERE d = ''' || sd2 || '''~0',
    'desk colaborador sem ligação não atende nenhum~outs~authenticated~SELECT count(*)::text FROM public.rz_support_desk_departments()~0',
    'trata membro pode tratar o ticket sem ser admin~mem1~authenticated~SELECT public.rz_can_handle_ticket(''' || tk || ''')::text~true',
    'trata membro do outro departamento não pode~mof~authenticated~SELECT public.rz_can_handle_ticket(''' || tk || ''')::text~false',
    'trata membro só da empresa B não pode~mem2~authenticated~SELECT public.rz_can_handle_ticket(''' || tk || ''')::text~false',
    'trata colaborador sem ligação não pode~outs~authenticated~SELECT public.rz_can_handle_ticket(''' || tk || ''')::text~false',
    'rls membro vê o ticket do departamento~mem1~authenticated~SELECT count(*)::text FROM public.support_tickets WHERE id = ''' || tk || '''~1',
    'rls membro não vê o ticket de um departamento que não atende~mem1~authenticated~SELECT count(*)::text FROM public.support_tickets WHERE id = ''' || tk3 || '''~0',
    'rls membro do outro departamento não vê o ticket~mof~authenticated~SELECT count(*)::text FROM public.support_tickets WHERE id = ''' || tk || '''~0',
    'auto membro responde e fica responsável~mem1~authenticated~WITH i AS (INSERT INTO public.support_ticket_replies (ticket_id, user_id, sender_role, message) VALUES (''' || tk || ''', ''' || mem1 || ''', ''admin'', ''zz'') RETURNING 1) SELECT ''ok'' FROM i~ok',
    'auto responsável passou a ser o membro~ada~postgres~SELECT (assignee_user_id = ''' || mem1 || ''')::text FROM public.support_tickets WHERE id = ''' || tk || '''~true',
    'recusa membro do outro departamento não responde~mof~authenticated~INSERT INTO public.support_ticket_replies (ticket_id, user_id, sender_role, message) VALUES (''' || tk || ''', ''' || mof || ''', ''admin'', ''zz'')~42501',
    'lista equipa do departamento: membro e equipa da ficha~mem1~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id IN (''' || mem1 || ''', ''' || tm1 || ''')~2',
    'lista admin fora da equipa não aparece quando há equipa~mem1~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id = ''' || ada || '''~0',
    'lista membro só da empresa B não aparece~mem1~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id = ''' || mem2 || '''~0',
    'lista o nome vem da ficha~mem1~authenticated~SELECT name FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id = ''' || mem1 || '''~ZZ Juliana',
    'lista carga do membro responsável~mem1~authenticated~SELECT open_count::text FROM public.support_ticket_assignees(''' || tk || ''') WHERE user_id = ''' || mem1 || '''~1',
    'lista sem equipa aparecem os admins da empresa~ada~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk3 || ''') WHERE user_id = ''' || ada || '''~1',
    'lista quem não trata o ticket é recusado~outs~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk || ''')~42501',
    'passar membro passa à equipa da ficha~mem1~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', ''' || tm1 || ''')) q~ok',
    'passar membro passa ao admin da empresa (continua elegível)~mem1~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', ''' || ada || ''')) q~ok',
    'passar o admin devolve ao membro~ada~authenticated~SELECT ''ok'' FROM (SELECT public.rz_assign_ticket(''' || tk || ''', ''' || mem1 || ''')) q~ok',
    'recusa membro não passa a quem não é elegível~mem1~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || outs || ''')::text~23514',
    'recusa membro não passa ao membro só da empresa B~mem1~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || mem2 || ''')::text~23514',
    'recusa membro do outro departamento não atribui~mof~authenticated~SELECT public.rz_assign_ticket(''' || tk || ''', ''' || mem1 || ''')::text~42501',
    'aviso o membro recebe o aviso de ticket novo~ada~postgres~SELECT (count(*) >= 1)::text FROM public.user_notifications WHERE user_id = ''' || mem1 || ''' AND title = ''Novo ticket de suporte'' AND created_at >= now() - interval ''1 minute''~true',
    'aviso o membro do outro departamento não recebe~ada~postgres~SELECT (count(*) = 0)::text FROM public.user_notifications WHERE user_id = ''' || mof || ''' AND title = ''Novo ticket de suporte''~true',
    'aviso o dono do ticket não recebe o seu próprio aviso~ada~postgres~SELECT (count(*) = 0)::text FROM public.user_notifications WHERE user_id = ''' || ow || ''' AND title = ''Novo ticket de suporte''~true',
    'aviso o membro só da empresa B não recebe o aviso de um ticket da empresa A~ada~postgres~SELECT (count(*) = 0)::text FROM public.user_notifications WHERE user_id = ''' || mem2 || ''' AND title = ''Novo ticket de suporte''~true',
    'lista equipa sem elegíveis: os admins da empresa aparecem~ada~authenticated~SELECT count(*)::text FROM public.support_ticket_assignees(''' || tk4 || ''') WHERE user_id = ''' || ada || '''~1',
    'membros rls admin só de empresa não lê as pertenças~cad~authenticated~SELECT count(*)::text FROM public.support_department_members~0',
    'membros rls admin só de empresa não adiciona membros~cad~authenticated~INSERT INTO public.support_department_members (support_department_id, user_id) VALUES (''' || sd || ''', ''' || cad || ''')~42501',
    'membros rls o membro vê só as suas pertenças~mem1~authenticated~SELECT count(*)::text FROM public.support_department_members~1',
    'membros rls o colaborador sem ligação não vê nada~outs~authenticated~SELECT count(*)::text FROM public.support_department_members~0',
    'membros rls o admin vê todas as pertenças~ada~authenticated~SELECT count(*)::text FROM public.support_department_members WHERE support_department_id IN (''' || sd || ''', ''' || sd2 || ''')~4',
    'membros rls o membro não se adiciona a outro departamento~mem1~authenticated~INSERT INTO public.support_department_members (support_department_id, user_id) VALUES (''' || sd2 || ''', ''' || mem1 || ''')~42501',
    'membros rls o membro não se remove~mem1~authenticated~WITH d AS (DELETE FROM public.support_department_members WHERE user_id = ''' || mem1 || ''' RETURNING 1) SELECT count(*)::text FROM d~0',
    'membros rls o dono do ticket não adiciona~ow~authenticated~INSERT INTO public.support_department_members (support_department_id, user_id) VALUES (''' || sd || ''', ''' || ow || ''')~42501',
    'membros rls o anon não lê~ada~postgres~SELECT has_table_privilege(''anon'', ''public.support_department_members'', ''SELECT'')::text~false',
    'pessoas o admin vê a equipa do departamento~ada~authenticated~SELECT count(*)::text FROM public.support_department_people() WHERE support_department_id = ''' || sd || ''' AND user_id IN (''' || mem1 || ''', ''' || tm1 || ''')~2',
    'pessoas o admin não vê quem não é do departamento~ada~authenticated~SELECT count(*)::text FROM public.support_department_people() WHERE support_department_id = ''' || sd || ''' AND user_id IN (''' || outs || ''', ''' || ow || ''', ''' || mof || ''')~0',
    'pessoas o membro vê a sua equipa~mem1~authenticated~SELECT count(*)::text FROM public.support_department_people() WHERE support_department_id = ''' || sd || ''' AND user_id IN (''' || mem1 || ''', ''' || tm1 || ''')~2',
    'pessoas o membro do outro departamento não vê esta equipa~mof~authenticated~SELECT count(*)::text FROM public.support_department_people() WHERE support_department_id = ''' || sd || '''~0',
    'pessoas o colaborador sem ligação não vê nada~outs~authenticated~SELECT count(*)::text FROM public.support_department_people()~0',
    'pessoas o dono do ticket não vê nada~ow~authenticated~SELECT count(*)::text FROM public.support_department_people()~0',
    'pessoas o anon não executa~ada~postgres~SELECT has_function_privilege(''anon'', ''public.support_department_people()'', ''EXECUTE'')::text~false',
    'nomes o dono vê o nome de quem o atende pelo support_people~ow~authenticated~SELECT name FROM public.support_people(ARRAY[''' || mem1 || '''::uuid])~ZZ Juliana',
    'remover o admin retira o membro~ada~authenticated~WITH d AS (DELETE FROM public.support_department_members WHERE support_department_id = ''' || sd || ''' AND user_id = ''' || mem1 || ''' RETURNING 1) SELECT count(*)::text FROM d~1',
    'remover o ex-membro já não pode tratar~ada~postgres~SELECT public.rz_user_can_handle_ticket(''' || mem1 || ''', ''' || tk || ''')::text~false',
    'remover o ex-membro já não atende o departamento~mem1~authenticated~SELECT count(*)::text FROM public.rz_support_desk_departments()~0',
    'adicionar o admin adiciona um membro~ada~authenticated~WITH i AS (INSERT INTO public.support_department_members (support_department_id, user_id, created_by) VALUES (''' || sd || ''', ''' || outs || ''', ''' || ada || ''') RETURNING 1) SELECT count(*)::text FROM i~1',
    'adicionar o novo membro já trata o ticket~outs~authenticated~SELECT public.rz_can_handle_ticket(''' || tk || ''')::text~true',
    'adicionar repetir a pertença falha por chave duplicada~ada~authenticated~INSERT INTO public.support_department_members (support_department_id, user_id) VALUES (''' || sd || ''', ''' || outs || ''')~23505',
    'apagar conta sem ficha, apagar a conta não dá erro~ada~postgres~WITH d AS (DELETE FROM auth.users WHERE id = ''' || dl || ''' RETURNING 1) SELECT count(*)::text FROM d~1',
    'apagar conta a pertença da conta apagada desapareceu~ada~postgres~SELECT count(*)::text FROM public.support_department_members WHERE user_id = ''' || dl || '''~0',
    'apagar departamento apagar o departamento não dá erro~ada~postgres~WITH d AS (DELETE FROM public.support_departments WHERE id = ''' || sd2 || ''' RETURNING 1) SELECT count(*)::text FROM d~1',
    'apagar departamento as pertenças do departamento saem~ada~postgres~SELECT count(*)::text FROM public.support_department_members WHERE support_department_id = ''' || sd2 || '''~0'
  ];

  FOR v_i IN 1 .. array_length(v_defs, 1) LOOP
    v_parts := string_to_array(v_defs[v_i], '~');
    v_role := v_parts[3];
    v_sql := v_parts[4];
    v_expect := v_parts[5];
    v_who := CASE v_parts[2]
      WHEN 'ada' THEN ada WHEN 'adb' THEN adb WHEN 'mem1' THEN mem1 WHEN 'mem2' THEN mem2
      WHEN 'mof' THEN mof WHEN 'tm1' THEN tm1 WHEN 'outs' THEN outs WHEN 'ow' THEN ow
      WHEN 'cad' THEN cad END;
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
