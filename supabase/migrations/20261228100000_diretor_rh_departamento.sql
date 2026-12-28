-- Realize 2.0 · O diretor de cada departamento é o RH desse departamento
-- (pedido do João, 28/12/2026: «vamos nos guiar pelo organograma»).
--
-- Regra única: quem tem a coroa de um departamento no organograma trata das pessoas TODAS desse
-- departamento, também as das outras empresas do mesmo grupo, porque é assim que o organograma as
-- junta. Um departamento sem diretor fica com o RH de hoje.
--   * Antes, o diretor só chegava às pessoas do departamento na SUA empresa.
--   * Só pode fazer o que a função já lhe dá (admin_group_permissions); aqui muda a quem chega.
--   * O diretor nunca decide o seu próprio pedido de ausência (secção 5).
--   * Continua fechado fora da empresa dele: contratos, vencimentos, documentos do RH, equipamento,
--     criar e apagar fichas.
-- Reverter: supabase/rollbacks/20261228100000_diretor_rh_departamento_rollback.sql

SET LOCAL lock_timeout = '5s';

-- 1) Quem tem a coroa -----------------------------------------------------------------------------

-- A regra da coroa sem depender da sessão. Não é exposta: o organograma usa org_department_leads().
CREATE OR REPLACE FUNCTION public.rz_department_leads_all()
RETURNS TABLE(employee_id uuid, user_id uuid, company_id uuid, department text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  WITH positions AS (
    SELECT e.id AS employee_id, e.user_id, e.company_id, jp.id AS position_id,
           coalesce(d.name, e.department) AS department
      FROM public.employees e
      JOIN public.job_positions jp ON public.rz_norm(jp.name) = public.rz_norm(e.position)
      LEFT JOIN public.departments d ON d.id = jp.department_id
     WHERE e.is_active AND e.user_id IS NOT NULL
    UNION
    SELECT e.id, e.user_id, e.company_id, x.position_id, d.name
      FROM public.employees e
      JOIN public.employee_extra_positions x ON x.employee_id = e.id
      JOIN public.job_positions jp ON jp.id = x.position_id
      JOIN public.departments d ON d.id = jp.department_id
     WHERE e.is_active AND e.user_id IS NOT NULL
  )
  SELECT DISTINCT p.employee_id, p.user_id, p.company_id, p.department
    FROM positions p
    JOIN public.admin_groups g ON g.job_position_id = p.position_id AND g.is_active
   WHERE coalesce(btrim(p.department), '') <> ''
     AND EXISTS (SELECT 1 FROM public.admin_group_permissions ap
                  WHERE ap.group_id = g.id AND (ap.can_view OR ap.can_edit OR ap.can_execute));
$$;
REVOKE ALL ON FUNCTION public.rz_department_leads_all() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rz_department_leads_all() TO service_role;

-- O organograma passa a ler a mesma regra (o resultado é igual ao de antes).
CREATE OR REPLACE FUNCTION public.org_department_leads()
RETURNS TABLE(employee_id uuid, department text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT l.employee_id, l.department
    FROM public.rz_department_leads_all() l
    JOIN public.org_chart_people() p ON p.employee_id = l.employee_id;
$$;

-- 2) As pessoas que o diretor com sessão tem a cargo ------------------------------------------------

-- Duas empresas são do mesmo grupo quando ambas estão ativas nele.
CREATE OR REPLACE FUNCTION public.rz_same_company_group(p_a uuid, p_b uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT p_a = p_b OR EXISTS (
    SELECT 1 FROM public.company_group_members a
      JOIN public.company_group_members b ON b.group_id = a.group_id AND b.status = 'ativo'
     WHERE a.company_id = p_a AND a.status = 'ativo' AND b.company_id = p_b);
$$;
REVOKE ALL ON FUNCTION public.rz_same_company_group(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rz_same_company_group(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.rz_led_employee_ids()
RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT coalesce(array_agg(DISTINCT o.id), ARRAY[]::uuid[])
    FROM public.rz_department_leads_all() l
    JOIN public.employees o ON public.rz_norm(o.department) = public.rz_norm(l.department)
   WHERE l.employee_id = ANY ((SELECT public.rz_my_own_employee_ids())::uuid[])
     AND o.id <> ALL ((SELECT public.rz_my_own_employee_ids())::uuid[])
     AND public.rz_same_company_group(l.company_id, o.company_id);
$$;
REVOKE ALL ON FUNCTION public.rz_led_employee_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rz_led_employee_ids() TO authenticated, service_role;

-- As mesmas pessoas, mas só se a função do diretor der essa permissão. É o que as regras usam.
CREATE OR REPLACE FUNCTION public.rz_led_ids_if(p_module text, p_permission text, p_topic text DEFAULT NULL)
RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN auth.uid() IS NOT NULL
                   AND public.has_module_permission(auth.uid(), p_module, p_permission, p_topic)
              THEN public.rz_led_employee_ids()
              ELSE ARRAY[]::uuid[] END;
$$;
REVOKE ALL ON FUNCTION public.rz_led_ids_if(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rz_led_ids_if(text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.rz_led_company_ids()
RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT coalesce(array_agg(DISTINCT e.company_id), ARRAY[]::uuid[])
    FROM public.employees e
   WHERE e.id = ANY ((SELECT public.rz_led_employee_ids())::uuid[]);
$$;
REVOKE ALL ON FUNCTION public.rz_led_company_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rz_led_company_ids() TO authenticated, service_role;

-- A equipa do administrador limitado passa a contar também estas pessoas (o resto fica igual).
CREATE OR REPLACE FUNCTION public.rz_my_team_employee_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  WITH RECURSIVE mine AS (
    SELECT e.id, e.company_id, e.department FROM employees e
    WHERE auth.uid() IS NOT NULL
      AND (e.user_id = ANY (public.rz_identity_ids(auth.uid()))
           OR e.admin_user_id = ANY (public.rz_identity_ids(auth.uid())))
  ),
  my_departments AS (
    SELECT m.company_id, m.department AS department FROM mine m
    UNION
    SELECT m.company_id, d.name
      FROM mine m
      JOIN employee_extra_positions x ON x.employee_id = m.id
      JOIN job_positions jp ON jp.id = x.position_id
      JOIN departments d ON d.id = jp.department_id
  ),
  base AS (
    SELECT e.id FROM employees e WHERE e.manager_id IN (SELECT id FROM mine)
    UNION
    SELECT o.id FROM employees o JOIN my_departments md
      ON o.company_id = md.company_id
     AND coalesce(btrim(md.department), '') <> ''
     AND public.rz_norm(o.department) = public.rz_norm(md.department)
  ),
  team(id) AS (
    SELECT id FROM base
    UNION
    SELECT e.id FROM employees e JOIN team t ON e.manager_id = t.id
  )
  SELECT t.id FROM team t WHERE t.id NOT IN (SELECT id FROM mine)
  UNION
  SELECT unnest(public.rz_led_employee_ids());
$$;

-- 3) O que o diretor passa a ver e a tratar ---------------------------------------------------------
-- Regras novas e estreitas, só somam. As restritivas «Equipa: admin limitado à equipa» continuam.

CREATE POLICY "Fichas: o diretor vê o seu departamento" ON public.employees
  FOR SELECT TO authenticated
  USING (id = ANY ((SELECT public.rz_led_ids_if('employees', 'view'))::uuid[]));
CREATE POLICY "Fichas: o diretor altera o seu departamento" ON public.employees
  FOR UPDATE TO authenticated
  USING (id = ANY ((SELECT public.rz_led_ids_if('employees', 'execute', 'edit'))::uuid[]))
  WITH CHECK (id = ANY ((SELECT public.rz_led_ids_if('employees', 'execute', 'edit'))::uuid[])
              AND company_id = ANY ((SELECT public.rz_led_company_ids())::uuid[]));

-- A regra acima escolhe as fichas; este gatilho escolhe os campos. Quem não administra a empresa só
-- altera dados da pessoa. Conta, email, empresa, departamento, função, responsável, estado e PRIMAVERA
-- ficam com quem administra a empresa, e uma coluna nova fica fechada até alguém a juntar aqui.
CREATE OR REPLACE FUNCTION public.rz_employees_director_columns_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  c_allowed CONSTANT text[] := ARRAY[
    'name', 'phone', 'hire_date', 'document_number', 'nationality', 'notes', 'updated_at', 'iban',
    'cartao_da', 'cartao_refeicao', 'safety_checkup_date', 'safety_checkup_renewal_months', 'birth_date',
    'nif', 'niss', 'address', 'postal_code', 'city', 'contract_daily_hours', 'contract_weekday_hours',
    'sexo', 'estado_civil', 'dependentes', 'titular_unico', 'incapacidade_pct', 'naturalidade',
    'cc_validade', 'passaporte_numero', 'passaporte_validade', 'carta_conducao_numero',
    'carta_conducao_categorias', 'carta_conducao_validade', 'habilitacoes'];
BEGIN
  IF current_user = 'authenticated'
     AND (to_jsonb(NEW) - c_allowed) IS DISTINCT FROM (to_jsonb(OLD) - c_allowed)
     AND NOT public.rz_admin_of_employee(OLD.id) THEN
    RAISE EXCEPTION 'Só quem administra a empresa muda a conta, o email, a empresa, o departamento, a função, o responsável, o estado ou os dados PRIMAVERA.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.rz_employees_director_columns_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER employees_director_columns_guard
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.rz_employees_director_columns_guard();

CREATE POLICY "Empresas: ver as do meu departamento" ON public.companies
  FOR SELECT TO authenticated
  USING (id = ANY ((SELECT public.rz_led_company_ids())::uuid[]));

CREATE POLICY "Ausências: o diretor vê o seu departamento" ON public.absences
  FOR SELECT TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'view'))::uuid[]));
-- A empresa do pedido não entra na regra ao alterar: há pedidos antigos com a empresa anterior da
-- pessoa, e o que conta é de quem é o pedido. O gatilho a seguir impede é que a mudem.
CREATE POLICY "Ausências: o diretor decide no seu departamento" ON public.absences
  FOR UPDATE TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[]))
  WITH CHECK (employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[]));
CREATE OR REPLACE FUNCTION public.rz_absences_company_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    -- A regra da empresa aceita qualquer pessoa da equipa, que agora inclui outras empresas do grupo.
    -- O pedido do próprio fica com rz_force_own_company.
    IF NEW.employee_id <> ALL (public.rz_my_own_employee_ids())
       AND NOT public.rz_admin_of_employee(NEW.employee_id)
       AND NOT public.rz_team_employee_in_company(NEW.employee_id, NEW.company_id) THEN
      RAISE EXCEPTION 'O pedido tem de ficar na empresa da pessoa.' USING ERRCODE = '42501';
    END IF;
  ELSIF (NEW.company_id, NEW.employee_id) IS DISTINCT FROM (OLD.company_id, OLD.employee_id)
        AND NOT public.rz_admin_of_employee(OLD.employee_id) THEN
    RAISE EXCEPTION 'A pessoa e a empresa de um pedido não se mudam.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.rz_absences_company_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER rz_absences_company_guard
  BEFORE INSERT OR UPDATE OF company_id, employee_id ON public.absences
  FOR EACH ROW EXECUTE FUNCTION public.rz_absences_company_guard();
-- Um pedido novo fica sempre na empresa da própria pessoa.
CREATE OR REPLACE FUNCTION public.rz_team_employee_in_company(p_employee uuid, p_company uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM public.employees e
                  WHERE e.id = p_employee AND e.company_id = p_company
                    AND e.id = ANY ((SELECT public.rz_team_employee_ids())::uuid[]));
$$;
REVOKE ALL ON FUNCTION public.rz_team_employee_in_company(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rz_team_employee_in_company(uuid, uuid) TO authenticated, service_role;
CREATE POLICY "Ausências: o diretor junta no seu departamento" ON public.absences
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[])
              AND public.rz_team_employee_in_company(employee_id, company_id));
CREATE POLICY "Ausências: o diretor apaga no seu departamento" ON public.absences
  FOR DELETE TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[]));

CREATE POLICY "Períodos de ausência: o diretor vê" ON public.absence_periods
  FOR SELECT TO authenticated
  USING (absence_id IN (SELECT a.id FROM public.absences a
    WHERE a.employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'view'))::uuid[])));
CREATE POLICY "Períodos de ausência: o diretor gere" ON public.absence_periods
  FOR ALL TO authenticated
  USING (absence_id IN (SELECT a.id FROM public.absences a
    WHERE a.employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[])))
  WITH CHECK (absence_id IN (SELECT a.id FROM public.absences a
    WHERE a.employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[])));

CREATE POLICY "Documentos de ausência: o diretor vê" ON public.absence_documents
  FOR SELECT TO authenticated
  USING (absence_id IN (SELECT a.id FROM public.absences a
    WHERE a.employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'view'))::uuid[])));
CREATE POLICY "Documentos de ausência: o diretor gere" ON public.absence_documents
  FOR ALL TO authenticated
  USING (absence_id IN (SELECT a.id FROM public.absences a
    WHERE a.employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[])))
  WITH CHECK (absence_id IN (SELECT a.id FROM public.absences a
    WHERE a.employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[])));

CREATE POLICY "Saldos de férias: o diretor vê" ON public.employee_vacation_balances
  FOR SELECT TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('employees', 'view'))::uuid[])
         OR employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'view'))::uuid[]));
CREATE POLICY "Saldos de férias: o diretor gere" ON public.employee_vacation_balances
  FOR ALL TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('employees', 'execute', 'vacation'))::uuid[]))
  WITH CHECK (employee_id = ANY ((SELECT public.rz_led_ids_if('employees', 'execute', 'vacation'))::uuid[]));

-- Ao aprovar, a app copia o documento do pedido (ex.: atestado) para os anexos da pessoa: só isso.
CREATE POLICY "Anexos da ficha: o diretor junta o do pedido" ON public.employee_attachments
  FOR INSERT TO authenticated
  WITH CHECK (source = 'absence'
              AND uploaded_by = (SELECT auth.uid())
              AND file_path LIKE employee_id::text || '/attachments/%'
              AND employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[]));
CREATE POLICY "Ficheiros da ficha: o diretor junta o do pedido" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'employee-files'
              AND (storage.foldername(name))[2] = 'attachments'
              AND (storage.foldername(name))[1] = ANY (
                (SELECT public.rz_led_ids_if('requests', 'execute', 'approve'))::uuid[]::text[]));
-- O caminho é conta/pedido/ficheiro: conta o pedido, porque a mesma conta pode ter pedidos de outra ficha.
CREATE OR REPLACE FUNCTION public.rz_led_request_folders()
RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT coalesce(array_agg(a.id::text), ARRAY[]::text[])
    FROM public.absences a
   WHERE a.employee_id = ANY ((SELECT public.rz_led_ids_if('requests', 'view'))::uuid[]);
$$;
REVOKE ALL ON FUNCTION public.rz_led_request_folders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rz_led_request_folders() TO authenticated, service_role;
CREATE POLICY "Documentos de ausência: o diretor abre" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'absence-documents'
         AND (storage.foldername(name))[2] = ANY ((SELECT public.rz_led_request_folders())::text[]));

-- Remarcar férias: a função da base só deixava quem administra a empresa.
DO $do$
DECLARE
  v_def text := pg_get_functiondef('public.reschedule_vacation(uuid,jsonb,text)'::regprocedure);
  c_old CONSTANT text := 'v_is_admin := public.rz_admin_of_employee(v_absence.employee_id);';
BEGIN
  IF position(c_old IN v_def) = 0 THEN
    RAISE EXCEPTION 'Verificação de administrador não encontrada em reschedule_vacation';
  END IF;
  EXECUTE replace(v_def, c_old,
    'v_is_admin := public.rz_admin_of_employee(v_absence.employee_id) OR v_absence.employee_id = ANY (public.rz_led_ids_if(''requests'', ''execute'', ''approve''));');
END
$do$;

-- 4) Ponto ------------------------------------------------------------------------------------------

CREATE POLICY "Ponto: o diretor vê o seu departamento" ON public.time_clock_entries
  FOR SELECT TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('timeclock', 'view'))::uuid[]));
CREATE POLICY "Ponto: tentativas do departamento do diretor" ON public.time_clock_attempts
  FOR SELECT TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('timeclock', 'view'))::uuid[]));
CREATE POLICY "Ponto: histórico do departamento do diretor" ON public.time_clock_entry_history
  FOR SELECT TO authenticated
  USING (employee_id = ANY ((SELECT public.rz_led_ids_if('timeclock', 'view'))::uuid[]));

CREATE POLICY "Ponto: locais das empresas do departamento do diretor" ON public.time_clock_locations
  FOR SELECT TO authenticated
  USING ((SELECT public.has_timeclock_permission(auth.uid(), 'view'))
         AND company_id = ANY ((SELECT public.rz_led_company_ids())::uuid[]));

-- rz_member_of_employee_company também abre contratos e vencimentos: por isso não se alarga essa,
-- cria-se uma só para o ponto. A permissão do ponto continua a ser vista ao lado, em cada função.
CREATE OR REPLACE FUNCTION public.rz_timeclock_reach(p_employee uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT public.rz_member_of_employee_company(p_employee)
      OR p_employee = ANY (public.rz_led_employee_ids());
$$;
REVOKE ALL ON FUNCTION public.rz_timeclock_reach(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rz_timeclock_reach(uuid) TO authenticated, service_role;

DO $do$
DECLARE
  v_fn regprocedure;
  v_def text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.time_clock_admin_create_entry(uuid,text,timestamptz,text,uuid,text,text)',
    'public.time_clock_admin_update_entry(uuid,text,timestamptz,text,text,text)',
    'public.time_clock_admin_set_status(uuid,text,text)',
    'public.time_clock_admin_review(uuid[],text,text)']::regprocedure[]
  LOOP
    v_def := pg_get_functiondef(v_fn);
    IF position('public.rz_member_of_employee_company(' IN v_def) = 0 THEN
      RAISE EXCEPTION 'Verificação de empresa não encontrada em %', v_fn;
    END IF;
    EXECUTE replace(v_def, 'public.rz_member_of_employee_company(', 'public.rz_timeclock_reach(');
  END LOOP;

  -- Esta percorre muitos registos: as pessoas do diretor calculam-se uma só vez.
  v_def := pg_get_functiondef('public.time_clock_recent_punchers(integer)'::regprocedure);
  IF position('public.rz_member_of_employee_company(e.employee_id)' IN v_def) = 0 THEN
    RAISE EXCEPTION 'Verificação de empresa não encontrada em time_clock_recent_punchers';
  END IF;
  EXECUTE replace(v_def, 'public.rz_member_of_employee_company(e.employee_id)',
    '(public.rz_member_of_employee_company(e.employee_id) OR e.employee_id = ANY ((SELECT public.rz_led_employee_ids())::uuid[]))');
END
$do$;

-- 5) Ninguém decide o seu próprio pedido ------------------------------------------------------------
-- Vale para escritas diretas da app. As funções da base (remarcar, cancelar) têm as suas regras e
-- correm com o dono da base; o administrador da empresa e o super admin continuam a poder.

CREATE OR REPLACE FUNCTION public.rz_block_own_absence_decision()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $$
DECLARE
  c_decided CONSTANT text[] := ARRAY['approved', 'rejected', 'partially_approved'];
  v_employees uuid[];
  v_own uuid;
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN coalesce(NEW, OLD);
  END IF;

  -- Só interessa quando mexe numa decisão. Apagar um pedido recusado continua a ser livre.
  IF NOT coalesce(
       CASE TG_OP
         WHEN 'INSERT' THEN NEW.status = ANY (c_decided)
         WHEN 'DELETE' THEN OLD.status IN ('approved', 'partially_approved')
         ELSE NEW.status = ANY (c_decided) OR OLD.status = ANY (c_decided)
       END, false) THEN
    RETURN coalesce(NEW, OLD);
  END IF;

  IF TG_TABLE_NAME = 'absences' THEN
    v_employees := ARRAY[
      CASE WHEN TG_OP <> 'INSERT' THEN OLD.employee_id END,
      CASE WHEN TG_OP <> 'DELETE' THEN NEW.employee_id END];
  ELSE
    SELECT array_agg(a.employee_id) INTO v_employees
      FROM public.absences a
     WHERE a.id IN (CASE WHEN TG_OP <> 'INSERT' THEN OLD.absence_id END,
                    CASE WHEN TG_OP <> 'DELETE' THEN NEW.absence_id END);
  END IF;

  FOR v_own IN
    SELECT DISTINCT x FROM unnest(v_employees) AS x
     WHERE x = ANY (public.rz_my_own_employee_ids())
  LOOP
    IF NOT public.rz_admin_of_employee(v_own) THEN
      RAISE EXCEPTION 'O seu próprio pedido tem de ser decidido por outra pessoa.' USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN coalesce(NEW, OLD);
END;
$$;
REVOKE ALL ON FUNCTION public.rz_block_own_absence_decision() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER rz_block_own_absence_decision
  BEFORE INSERT OR UPDATE OR DELETE ON public.absences
  FOR EACH ROW EXECUTE FUNCTION public.rz_block_own_absence_decision();
CREATE TRIGGER rz_block_own_absence_decision
  BEFORE INSERT OR UPDATE OR DELETE ON public.absence_periods
  FOR EACH ROW EXECUTE FUNCTION public.rz_block_own_absence_decision();

-- 6) Quem recebe o aviso de um pedido novo ----------------------------------------------------------

-- Os diretores do departamento de quem pede que o podem aprovar. Vazio = segue para o RH de hoje:
-- departamento sem diretor, ou o próprio diretor a pedir.
CREATE OR REPLACE FUNCTION public.absence_notice_recipients(p_employee uuid)
RETURNS TABLE(email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  WITH leads AS (
    SELECT l.employee_id, l.user_id
      FROM public.employees me
      JOIN public.rz_department_leads_all() l
        ON public.rz_norm(l.department) = public.rz_norm(me.department)
       AND public.rz_same_company_group(l.company_id, me.company_id)
     WHERE me.id = p_employee
  )
  SELECT DISTINCT lower(btrim(e.email))
    FROM leads l JOIN public.employees e ON e.id = l.employee_id
   WHERE NOT EXISTS (SELECT 1 FROM leads own WHERE own.employee_id = p_employee)
     AND coalesce(btrim(e.email), '') <> ''
     AND public.has_module_permission(l.user_id, 'requests', 'execute', 'approve');
$$;
REVOKE ALL ON FUNCTION public.absence_notice_recipients(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.absence_notice_recipients(uuid) TO service_role;
