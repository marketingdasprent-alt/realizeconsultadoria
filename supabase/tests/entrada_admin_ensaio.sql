-- Ensaio da entrada na administração (account_switch_target('admin')). NÃO altera nada de forma permanente:
-- cria contas sintéticas (@invalid.example), testa e termina SEMPRE com RAISE EXCEPTION, que anula a
-- transação. O relatório vem na mensagem do erro, entre FP_BEGIN e FP_END (a mensagem vermelha é o relatório).
--
-- ORDEM: antes da migração 20261202180000 falham os casos coAdmin e sup; depois -> tudo ok.
-- Cenário: plain (colaborador), coAdmin (pertença admin ativa), gestor (pertença gestor), removido (pertença
-- admin removida), sup (super admin ativo), supOff (super admin retirado), roleAdmin (papel admin, como
-- antes). Todas as contas partilham uma empresa sintética ZZ.

DO $t$
DECLARE
  v_names text[] := ARRAY['plain','coAdmin','gestor','removido','sup','supOff','roleAdmin'];
  v_ids uuid[] := ARRAY[]::uuid[];
  v_k integer;
  v_co uuid;
  v_nif text := 'ZZ' || substr(upper(md5(gen_random_uuid()::text)), 1, 8);
  v_got uuid;
  v_expect_self boolean;
  v_rep text := '';
  v_pass integer := 0;
  v_fail integer := 0;
BEGIN
  FOR v_k IN 1 .. array_length(v_names, 1) LOOP
    v_ids := v_ids || gen_random_uuid();
    INSERT INTO auth.users (id, instance_id, aud, role, email, created_at, updated_at)
    VALUES (v_ids[v_k], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'zz-entrada-' || v_names[v_k] || '@invalid.example', now(), now());
  END LOOP;

  INSERT INTO public.companies (name, nif, email) VALUES ('ZZ Entrada', v_nif, 'e@invalid.example')
    RETURNING id INTO v_co;
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
    VALUES (v_co, v_ids[1], 'colaborador', 'convite', 'ativo');
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
    VALUES (v_co, v_ids[2], 'admin', 'convite', 'ativo');
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
    VALUES (v_co, v_ids[3], 'gestor', 'convite', 'ativo');
  INSERT INTO public.company_memberships (company_id, user_id, role, origin, status)
    VALUES (v_co, v_ids[4], 'admin', 'convite', 'removido');
  INSERT INTO public.platform_admins (user_id, active, mfa_required) VALUES (v_ids[5], true, false);
  INSERT INTO public.platform_admins (user_id, active, mfa_required) VALUES (v_ids[6], false, false);
  INSERT INTO public.user_roles (user_id, role) VALUES (v_ids[7], 'admin');

  FOR v_k IN 1 .. array_length(v_names, 1) LOOP
    v_got := public.account_switch_target(v_ids[v_k], 'admin');
    v_expect_self := v_names[v_k] IN ('coAdmin', 'sup', 'roleAdmin');
    IF (v_expect_self AND v_got = v_ids[v_k]) OR (NOT v_expect_self AND v_got IS NULL) THEN
      v_pass := v_pass + 1;
      v_rep := v_rep || 'OK    ' || v_names[v_k] || E'\n';
    ELSE
      v_fail := v_fail + 1;
      v_rep := v_rep || 'FALHA ' || v_names[v_k] || ' esperado='
               || CASE WHEN v_expect_self THEN 'a própria conta' ELSE 'null' END
               || ' obtido=' || coalesce(v_got::text, 'null') || E'\n';
    END IF;
  END LOOP;

  RAISE EXCEPTION 'FP_BEGIN%FP_END', E'\n' || v_rep || 'TOTAL ok=' || v_pass || ' falhas=' || v_fail || E'\n';
END
$t$;
