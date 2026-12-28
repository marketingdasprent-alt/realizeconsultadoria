-- Ensaio de «o diretor é o RH do seu departamento». NÃO altera nada de forma permanente: cria dados sintéticos,
-- testa as regras e termina SEMPRE com RAISE EXCEPTION, o que anula a transação inteira. O relatório vem na
-- mensagem do erro, entre FP_BEGIN e FP_END. A mensagem vermelha é o relatório, não um erro.
--
-- ORDEM: correr DEPOIS da migração 20261228100000 (ou colar a migração antes deste bloco, no mesmo envio: assim
-- também se ensaia a própria migração sem a aplicar).
-- Cenário: empresas A e B no mesmo grupo, C noutro grupo.
--   dir = Diretor TVDE (A) · co = outro Diretor TVDE (A) · fro = gestor TVDE com função extra Diretor de Frota (A)
--   ta = TVDE em A · tb = TVDE em B · fb = Frota em B · cb = Contabilidade em B (sem diretor) · tc = TVDE em C

DO $t$
DECLARE
  v_names text[] := ARRAY['dir','co','fro','ta','tb','fb','cb','tc'];
  v_comp text[] := ARRAY['A','A','A','A','B','B','B','C'];
  v_pos text[] := ARRAY['Diretor TVDE','Diretor TVDE','Gestor TVDE','Gestor TVDE','Gestor TVDE','Transferista','Faturação','Gestor TVDE'];
  v_dep text[] := ARRAY['TVDE','TVDE','TVDE','TVDE','TVDE','Frota','Contabilidade','TVDE'];
  u uuid[] := ARRAY[]::uuid[];  -- contas
  f uuid[] := ARRAY[]::uuid[];  -- fichas
  a uuid[] := ARRAY[]::uuid[];  -- um pedido pendente por pessoa
  v_id uuid; k uuid[] := ARRAY[]::uuid[]; g1 uuid; g2 uuid; v_te uuid; v_nl uuid; v_sb uuid;
  v_nif text := 'ZZ' || substr(upper(md5(gen_random_uuid()::text)), 1, 8);
  v_defs text[]; v_parts text[]; v_i integer; v_n integer; v_got text; v_msg text; v_old text; v_new text;
  v_rep text := ''; v_pass integer := 0; v_fail integer := 0; r record;
BEGIN
  FOR v_i IN 1 .. 3 LOOP
    INSERT INTO public.companies (name, nif, email)
    VALUES ('ZZ DRH ' || v_i, v_nif || v_i, 'zz' || v_i || '@invalid.example') RETURNING id INTO v_id;
    k := k || v_id;
  END LOOP;
  INSERT INTO public.company_groups (name) VALUES ('ZZ Grupo 1') RETURNING id INTO g1;
  INSERT INTO public.company_groups (name) VALUES ('ZZ Grupo 2') RETURNING id INTO g2;
  INSERT INTO public.company_group_members (group_id, company_id, status)
  VALUES (g1, k[1], 'ativo'), (g1, k[2], 'ativo'), (g2, k[3], 'ativo');

  FOR v_i IN 1 .. array_length(v_names, 1) LOOP
    u := u || gen_random_uuid();
    INSERT INTO auth.users (id, instance_id, aud, role, email, created_at, updated_at)
    VALUES (u[v_i], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'zz-drh-' || v_names[v_i] || '@invalid.example', now(), now());
    INSERT INTO public.employees (company_id, user_id, name, email, department, position)
    VALUES (k[position(v_comp[v_i] IN 'ABC')], u[v_i], 'ZZ ' || v_names[v_i],
            'zz-drh-' || v_names[v_i] || '@invalid.example', v_dep[v_i], v_pos[v_i]) RETURNING id INTO v_id;
    f := f || v_id;
    INSERT INTO public.absences (employee_id, company_id, absence_type, start_date, end_date)
    VALUES (v_id, k[position(v_comp[v_i] IN 'ABC')], 'vacation', '2027-06-07', '2027-06-08') RETURNING id INTO v_id;
    a := a || v_id;
    INSERT INTO public.absence_periods (absence_id, start_date, end_date, business_days)
    VALUES (v_id, '2027-06-07', '2027-06-08', 2);
  END LOOP;
  INSERT INTO public.company_memberships (company_id, user_id, employee_id, role, origin)
  SELECT k[2], u[7], f[7], 'admin', 'suporte' WHERE NOT EXISTS (
    SELECT 1 FROM public.company_memberships WHERE company_id = k[2] AND user_id = u[7]);
  UPDATE public.company_memberships SET role = 'admin' WHERE company_id = k[2] AND user_id = u[7];
  INSERT INTO public.employee_extra_positions (employee_id, position_id)
  SELECT f[3], id FROM public.job_positions WHERE name = 'Diretor de Frota';
  INSERT INTO public.employee_vacation_balances (employee_id, year, total_days, used_days)
  VALUES (f[5], 2027, 22, 0), (f[7], 2027, 22, 0) ON CONFLICT DO NOTHING;
  INSERT INTO public.time_clock_entries (employee_id, company_id, entry_type, source, status)
  VALUES (f[5], k[2], 'in', 'admin', 'pending') RETURNING id INTO v_te;
  INSERT INTO public.time_clock_entries (employee_id, company_id, entry_type, source, status)
  VALUES (f[7], k[2], 'in', 'admin', 'pending');

  INSERT INTO public.employees (company_id, name, email, department, position)
  VALUES (k[2], 'ZZ nl', 'zz-drh-nl@invalid.example', 'TVDE', 'Gestor TVDE') RETURNING id INTO v_nl;
  INSERT INTO public.employees (company_id, name, email, department, position, manager_id)
  VALUES (k[1], 'ZZ sub', 'zz-drh-sub@invalid.example', 'Contabilidade', 'Faturação', f[1]) RETURNING id INTO v_sb;
  INSERT INTO public.time_clock_locations (company_id, name, latitude, longitude)
  VALUES (k[2], 'ZZ B', 38.7, -9.1), (k[3], 'ZZ C', 38.7, -9.1);

  -- $uN / $fN / $aN / $kN = conta, ficha, pedido e empresa N; $te = o ponto do tb; $nl = ficha TVDE em B sem conta
  v_defs := ARRAY[
    'dir: vê as fichas do departamento nas duas empresas do grupo~1~SELECT string_agg(name, '','' ORDER BY name) FROM employees~ZZ co,ZZ dir,ZZ fro,ZZ nl,ZZ sub,ZZ ta,ZZ tb',
    'dir: vê os pedidos do tb~1~SELECT count(*)::text FROM absences WHERE id = ''$a5''~1',
    'dir: não vê os da Frota, da Contabilidade nem do outro grupo~1~SELECT count(*)::text FROM absences WHERE id IN (''$a6'',''$a7'',''$a8'')~0',
    'dir: vê o nome da empresa do tb, não a do outro grupo~1~SELECT count(*)::text FROM companies WHERE id IN (''$k2'',''$k3'')~1',
    'dir: vê o saldo de férias do tb~1~SELECT count(*)::text FROM employee_vacation_balances WHERE employee_id IN (''$f5'',''$f7'')~1',
    'dir: altera a ficha do tb~1~WITH x AS (UPDATE employees SET notes = ''zz'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'dir: não altera a ficha do cb~1~WITH x AS (UPDATE employees SET notes = ''zz'' WHERE id = ''$f7'' RETURNING 1) SELECT count(*)::text FROM x~0',
    'dir: não passa o tb para a empresa do outro grupo~1~WITH x AS (UPDATE employees SET company_id = ''$k3'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não puxa o tb para a sua empresa~1~WITH x AS (UPDATE employees SET company_id = ''$k1'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não muda o departamento do tb~1~WITH x AS (UPDATE employees SET department = ''Suporte'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não desativa o tb~1~WITH x AS (UPDATE employees SET is_active = false WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não muda o departamento nem na sua empresa~1~WITH x AS (UPDATE employees SET department = ''Suporte'' WHERE id = ''$f4'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não fica com uma ficha sem conta~1~WITH x AS (UPDATE employees SET user_id = ''$u1'', is_active = false WHERE id = ''$nl'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não muda o responsável do tb~1~WITH x AS (UPDATE employees SET manager_id = NULL, primavera_code = ''ZZ1'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: grava a ficha com a organização igual~1~WITH x AS (UPDATE employees SET department = department, position = position, is_active = is_active, phone = ''910000000'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'dir: não muda a empresa do pedido do tb~1~WITH x AS (UPDATE absences SET company_id = ''$k1'' WHERE id = ''$a5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não passa o pedido do tb para outra pessoa~1~WITH x AS (UPDATE absences SET employee_id = ''$f4'' WHERE id = ''$a5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: abre a pasta do atestado do tb, não a do cb~1~SELECT (''$a5'' = ANY (public.rz_led_request_folders()) AND ''$a7'' <> ALL (public.rz_led_request_folders()))::text~true',
    'dir: vê o local do ponto da empresa B, não o da C~1~SELECT count(*)::text FROM time_clock_locations WHERE company_id IN (''$k2'',''$k3'')~1',
    'dir: a lista de quem picou traz o tb e não o cb~1~SELECT count(*)::text FROM time_clock_recent_punchers(30) p WHERE p::text LIKE ''%$f5%'' OR p::text LIKE ''%$f7%''~1',
    'dir: não cria fichas na empresa B~1~WITH x AS (INSERT INTO employees (company_id, name, email, department) VALUES (''$k2'', ''ZZ n'', ''zz-n@invalid.example'', ''TVDE'') RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não apaga a ficha do tb~1~WITH x AS (DELETE FROM employees WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~0',
    'dir: aprova o pedido do tb~1~WITH x AS (UPDATE absences SET status = ''approved'', approved_by = ''$u1'' WHERE id = ''$a5'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'dir: aprova os períodos do tb~1~WITH x AS (UPDATE absence_periods SET status = ''approved'' WHERE absence_id = ''$a5'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'dir: as férias aprovadas do tb contam no saldo~1~SELECT used_days::int::text FROM employee_vacation_balances WHERE employee_id = ''$f5'' AND year = 2027~2',
    'dir: não aprova o do cb (sem diretor)~1~WITH x AS (UPDATE absences SET status = ''approved'' WHERE id = ''$a7'' RETURNING 1) SELECT count(*)::text FROM x~0',
    'dir: não aprova o do outro grupo~1~WITH x AS (UPDATE absences SET status = ''approved'' WHERE id = ''$a8'' RETURNING 1) SELECT count(*)::text FROM x~0',
    'dir: não aprova o seu~1~WITH x AS (UPDATE absences SET status = ''approved'' WHERE id = ''$a1'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não aprova os seus períodos~1~WITH x AS (UPDATE absence_periods SET status = ''approved'' WHERE absence_id = ''$a1'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não cria um pedido seu já aprovado~1~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date, status) VALUES (''$f1'', ''$k1'', ''vacation'', ''2027-09-06'', ''2027-09-07'', ''approved'') RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: continua a poder pedir férias~1~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date) VALUES (''$f1'', ''$k1'', ''vacation'', ''2027-09-06'', ''2027-09-07'') RETURNING 1) SELECT count(*)::text FROM x~1',
    'co: o outro diretor aprova o do dir~2~WITH x AS (UPDATE absences SET status = ''approved'' WHERE id = ''$a1'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'dir: não anula o seu depois de aprovado~1~WITH x AS (UPDATE absences SET status = ''pending'' WHERE id = ''$a1'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: não apaga o seu depois de aprovado~1~WITH x AS (DELETE FROM absences WHERE id = ''$a1'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: remarca as férias aprovadas do tb e ficam aprovadas~1~SELECT public.reschedule_vacation(''$a5'', ''[{"start_date":"2027-07-05","end_date":"2027-07-06","period_type":"full_day"}]''::jsonb, NULL)~approved',
    'dir: não remarca as do cb~1~SELECT public.reschedule_vacation(''$a7'', ''[{"start_date":"2027-07-05","end_date":"2027-07-06","period_type":"full_day"}]''::jsonb, NULL)~P0001',
    'dir: ao remarcar as suas, voltam a pendente~1~SELECT public.reschedule_vacation(''$a1'', ''[{"start_date":"2027-07-05","end_date":"2027-07-06","period_type":"full_day"}]''::jsonb, NULL)~pending',
    'ta: não remarca as do tb~4~SELECT public.reschedule_vacation(''$a5'', ''[{"start_date":"2027-07-05","end_date":"2027-07-06","period_type":"full_day"}]''::jsonb, NULL)~P0001',
    'dir: junta uma ausência aprovada ao tb~1~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date, status) VALUES (''$f5'', ''$k2'', ''vacation'', ''2027-10-04'', ''2027-10-05'', ''approved'') RETURNING 1) SELECT count(*)::text FROM x~1',
    'dir: não junta uma ausência do tb à sua empresa~1~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date) VALUES (''$f5'', ''$k1'', ''vacation'', ''2027-11-08'', ''2027-11-09'') RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: continua a juntar uma ausência a quem lhe responde noutro departamento~1~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date) VALUES (''$sb'', ''$k1'', ''vacation'', ''2027-11-08'', ''2027-11-09'') RETURNING 1) SELECT count(*)::text FROM x~1',
    'dir: não junta uma ausência ao cb~1~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date, status) VALUES (''$f7'', ''$k2'', ''vacation'', ''2027-10-04'', ''2027-10-05'', ''approved'') RETURNING 1) SELECT count(*)::text FROM x~42501',
    'dir: vê o ponto do tb e não o do cb~1~SELECT count(*)::text FROM time_clock_entries WHERE company_id = ''$k2''~1',
    'dir: aprova o ponto do tb~1~SELECT time_clock_admin_review(ARRAY[''$te'']::uuid[], ''approve'', NULL)::text~1',
    'fro: não aprova o ponto do tb~3~SELECT time_clock_admin_review(ARRAY[''$te'']::uuid[], ''approve'', NULL)::text~42501',
    'dir: contratos e vencimentos do tb continuam fechados~1~SELECT (public.rz_member_of_employee_company(''$f5'') OR public.rz_admin_of_employee(''$f5''))::text~false',
    'dir: anexa o documento do pedido do tb~1~WITH x AS (INSERT INTO employee_attachments (employee_id, file_name, file_path, file_size, mime_type, source, uploaded_by) VALUES (''$f5'', ''a.pdf'', ''$f5/attachments/a.pdf'', 1, ''application/pdf'', ''absence'', ''$u1'')) SELECT ''ok''~ok',
    'dir: não anexa outro tipo de documento~1~WITH x AS (INSERT INTO employee_attachments (employee_id, file_name, file_path, file_size, mime_type, source, uploaded_by) VALUES (''$f5'', ''a.pdf'', ''$f5/attachments/a.pdf'', 1, ''application/pdf'', ''hr'', ''$u1'')) SELECT ''ok''~42501',
    'dir: não vê os anexos do tb~1~SELECT count(*)::text FROM employee_attachments WHERE employee_id = ''$f5''~0',
    'dir: guarda o ficheiro do pedido na pasta do tb~1~WITH x AS (INSERT INTO storage.objects (bucket_id, name) VALUES (''employee-files'', ''$f5/attachments/a.pdf'')) SELECT ''ok''~ok',
    'dir: não guarda ficheiros na pasta do cb~1~WITH x AS (INSERT INTO storage.objects (bucket_id, name) VALUES (''employee-files'', ''$f7/attachments/a.pdf'')) SELECT ''ok''~42501',
    'fro: a função extra abre a Frota na empresa B~3~SELECT count(*)::text FROM absences WHERE id = ''$a6''~1',
    'fro: não abre o TVDE da empresa B~3~SELECT count(*)::text FROM absences WHERE id = ''$a5''~0',
    'fro: aprova o do fb~3~WITH x AS (UPDATE absences SET status = ''approved'' WHERE id = ''$a6'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'ta: colaborador sem função de diretor só vê a sua ficha~4~SELECT string_agg(name, '','') FROM employees~ZZ ta',
    'ta: não decide o do tb~4~WITH x AS (UPDATE absences SET status = ''rejected'' WHERE id = ''$a5'' RETURNING 1) SELECT count(*)::text FROM x~0',
    'ta: não cria um pedido seu já aprovado~4~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date, status) VALUES (''$f4'', ''$k1'', ''vacation'', ''2027-09-06'', ''2027-09-07'', ''approved'')) SELECT ''ok''~42501',
    'ta: apaga o seu pendente~4~WITH x AS (DELETE FROM absences WHERE id = ''$a4'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'ta: não chega às funções internas~4~SELECT count(*)::text FROM public.rz_department_leads_all()~42501',
    'ta: não lê os emails de aviso~4~SELECT count(*)::text FROM public.absence_notice_recipients(''$f5'')~42501',
    'aviso do tb vai para os dois diretores TVDE~0~SELECT string_agg(email, '','' ORDER BY email) FROM public.absence_notice_recipients(''$f5'')~zz-drh-co@invalid.example,zz-drh-dir@invalid.example',
    'aviso do fb vai para a função extra~0~SELECT string_agg(email, '','') FROM public.absence_notice_recipients(''$f6'')~zz-drh-fro@invalid.example',
    'aviso do cb fica com o RH de hoje~0~SELECT count(*)::text FROM public.absence_notice_recipients(''$f7'')~0',
    'aviso do próprio diretor fica com o RH de hoje~0~SELECT count(*)::text FROM public.absence_notice_recipients(''$f1'')~0',
    'aviso do tc não vai para diretores de outro grupo~0~SELECT count(*)::text FROM public.absence_notice_recipients(''$f8'')~0',
    'cb, admin da empresa B: não nomeia diretores~7~WITH x AS (UPDATE employees SET position = ''Diretor TVDE'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~42501',
    'cb, admin da empresa B: continua a mudar o departamento~7~WITH x AS (UPDATE employees SET department = ''Suporte'' WHERE id = ''$f5'' RETURNING 1) SELECT count(*)::text FROM x~1',
    'cb, admin da empresa B: continua a juntar ausências na sua empresa~7~WITH x AS (INSERT INTO absences (employee_id, company_id, absence_type, start_date, end_date) VALUES (''$f5'', ''$k2'', ''vacation'', ''2027-11-08'', ''2027-11-09'') RETURNING 1) SELECT count(*)::text FROM x~1'
  ];

  FOR v_i IN 1 .. array_length(v_defs, 1) LOOP
    v_parts := string_to_array(v_defs[v_i], '~');
    FOR v_n IN 1 .. 8 LOOP
      v_parts[3] := replace(replace(replace(v_parts[3], '$u' || v_n, u[v_n]::text), '$f' || v_n, f[v_n]::text), '$a' || v_n, a[v_n]::text);
      IF v_n <= 3 THEN v_parts[3] := replace(v_parts[3], '$k' || v_n, k[v_n]::text); END IF;
    END LOOP;
    v_parts[3] := replace(replace(replace(v_parts[3], '$te', v_te::text), '$nl', v_nl::text), '$sb', v_sb::text);
    v_n := v_parts[2]::integer;
    PERFORM set_config('request.jwt.claim.sub', coalesce(u[v_n]::text, ''), true);
    PERFORM set_config('request.jwt.claims', CASE WHEN v_n = 0 THEN '{}' ELSE
      json_build_object('sub', u[v_n], 'role', 'authenticated', 'amr', json_build_array(json_build_object(
        'method', 'password', 'timestamp', extract(epoch FROM now())::bigint)))::text END, true);
    v_got := NULL; v_msg := NULL;
    BEGIN
      IF v_n > 0 THEN EXECUTE 'SET LOCAL ROLE authenticated'; END IF;
      EXECUTE v_parts[3] INTO v_got;
      EXECUTE 'RESET ROLE';
    EXCEPTION WHEN OTHERS THEN
      v_got := SQLSTATE; v_msg := SQLERRM;
      EXECUTE 'RESET ROLE';
    END;
    IF v_got = v_parts[4] THEN
      v_pass := v_pass + 1;
    ELSE
      v_fail := v_fail + 1;
      v_rep := v_rep || 'FALHA ' || v_i || ' ' || v_parts[1] || ' esperado=' || v_parts[4] || ' obtido='
               || coalesce(v_got, 'null') || coalesce(' (' || v_msg || ')', '') || E'\n';
    END IF;
  END LOOP;

  -- Dados reais, só leitura: a coroa do organograma tem de sair igual à regra antiga, numa conta por empresa;
  -- e quantas pessoas cada diretor passa a ter a cargo.
  FOR r IN SELECT DISTINCT ON (e.company_id) e.user_id FROM public.employees e
            WHERE e.is_active AND e.user_id IS NOT NULL ORDER BY e.company_id, e.created_at LOOP
    PERFORM set_config('request.jwt.claim.sub', r.user_id::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', r.user_id, 'role', 'authenticated')::text, true);
    SELECT string_agg(employee_id || department, ',' ORDER BY employee_id, department) INTO v_new
      FROM public.org_department_leads();
    WITH positions AS (
      SELECT e.id AS employee_id, jp.id AS position_id, coalesce(d.name, e.department) AS department
        FROM public.employees e JOIN public.job_positions jp ON public.rz_norm(jp.name) = public.rz_norm(e.position)
        LEFT JOIN public.departments d ON d.id = jp.department_id WHERE e.is_active
      UNION
      SELECT x.employee_id, x.position_id, d.name FROM public.employee_extra_positions x
        JOIN public.employees e ON e.id = x.employee_id AND e.is_active
        JOIN public.job_positions jp ON jp.id = x.position_id JOIN public.departments d ON d.id = jp.department_id),
    old AS (SELECT DISTINCT p.employee_id, p.department FROM positions p
      JOIN public.org_chart_people() v ON v.employee_id = p.employee_id
      JOIN public.admin_groups g ON g.job_position_id = p.position_id AND g.is_active
     WHERE coalesce(btrim(p.department), '') <> '' AND EXISTS (SELECT 1 FROM public.admin_group_permissions ap
            WHERE ap.group_id = g.id AND (ap.can_view OR ap.can_edit OR ap.can_execute)))
    SELECT string_agg(employee_id || department, ',' ORDER BY employee_id, department) INTO v_old FROM old;
    IF v_old IS DISTINCT FROM v_new THEN
      v_fail := v_fail + 1; v_rep := v_rep || 'FALHA organograma diferente' || E'\n';
    ELSE v_pass := v_pass + 1; END IF;
  END LOOP;
  FOR r IN SELECT l.user_id, string_agg(DISTINCT l.department, '+') AS dep FROM public.rz_department_leads_all() l
            WHERE l.user_id <> ALL (u) GROUP BY 1 ORDER BY 2 LOOP
    PERFORM set_config('request.jwt.claim.sub', r.user_id::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', r.user_id, 'role', 'authenticated')::text, true);
    SELECT v_rep || 'INFO  ' || r.dep || ': ' || count(*) || ' pessoas a cargo em ' || count(DISTINCT e.company_id)
           || ' empresa(s)' || E'\n' INTO v_rep
      FROM public.employees e WHERE e.id = ANY (public.rz_led_employee_ids()) AND e.is_active;
  END LOOP;

  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{}', true);
  RAISE EXCEPTION 'FP_BEGIN%FP_END', E'\n' || v_rep || 'TOTAL ok=' || v_pass || ' falhas=' || v_fail || E'\n';
END
$t$;
