-- Rollback de 20261228100000_diretor_rh_departamento.sql: o diretor volta a chegar só às pessoas do
-- departamento na sua empresa. Não apaga dados: o que os diretores aprovaram entretanto fica.
-- A função de borda send-absence-notification usa a lista de hoje quando absence_notice_recipients
-- não existe, por isso não precisa de ser reposta ao mesmo tempo.

SET LOCAL lock_timeout = '5s';

DROP FUNCTION IF EXISTS public.absence_notice_recipients(uuid);

DROP TRIGGER IF EXISTS rz_block_own_absence_decision ON public.absence_periods;
DROP TRIGGER IF EXISTS rz_block_own_absence_decision ON public.absences;
DROP FUNCTION IF EXISTS public.rz_block_own_absence_decision();
DROP TRIGGER IF EXISTS rz_absences_company_guard ON public.absences;
DROP FUNCTION IF EXISTS public.rz_absences_company_guard();

DO $do$
DECLARE
  v_fn regprocedure;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.time_clock_admin_create_entry(uuid,text,timestamptz,text,uuid,text,text)',
    'public.time_clock_admin_update_entry(uuid,text,timestamptz,text,text,text)',
    'public.time_clock_admin_set_status(uuid,text,text)',
    'public.time_clock_admin_review(uuid[],text,text)']::regprocedure[]
  LOOP
    EXECUTE replace(pg_get_functiondef(v_fn), 'public.rz_timeclock_reach(', 'public.rz_member_of_employee_company(');
  END LOOP;
  EXECUTE replace(pg_get_functiondef('public.time_clock_recent_punchers(integer)'::regprocedure),
    '(public.rz_member_of_employee_company(e.employee_id) OR e.employee_id = ANY ((SELECT public.rz_led_employee_ids())::uuid[]))',
    'public.rz_member_of_employee_company(e.employee_id)');
  EXECUTE replace(pg_get_functiondef('public.reschedule_vacation(uuid,jsonb,text)'::regprocedure),
    ' OR v_absence.employee_id = ANY (public.rz_led_ids_if(''requests'', ''execute'', ''approve''));', ';');
  IF EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
              AND (p.proname LIKE 'time_clock%' OR p.proname = 'reschedule_vacation')
              AND p.prosrc ~ 'rz_timeclock_reach|rz_led_') THEN
    RAISE EXCEPTION 'Uma função mudou depois da migração: repor à mão antes de continuar.';
  END IF;
END
$do$;
DROP FUNCTION IF EXISTS public.rz_timeclock_reach(uuid);

DROP POLICY IF EXISTS "Ponto: locais das empresas do departamento do diretor" ON public.time_clock_locations;
DROP POLICY IF EXISTS "Ponto: histórico do departamento do diretor" ON public.time_clock_entry_history;
DROP POLICY IF EXISTS "Ponto: tentativas do departamento do diretor" ON public.time_clock_attempts;
DROP POLICY IF EXISTS "Ponto: o diretor vê o seu departamento" ON public.time_clock_entries;
DROP POLICY IF EXISTS "Documentos de ausência: o diretor abre" ON storage.objects;
DROP POLICY IF EXISTS "Ficheiros da ficha: o diretor junta o do pedido" ON storage.objects;
DROP POLICY IF EXISTS "Anexos da ficha: o diretor junta o do pedido" ON public.employee_attachments;
DROP POLICY IF EXISTS "Saldos de férias: o diretor gere" ON public.employee_vacation_balances;
DROP POLICY IF EXISTS "Saldos de férias: o diretor vê" ON public.employee_vacation_balances;
DROP POLICY IF EXISTS "Documentos de ausência: o diretor gere" ON public.absence_documents;
DROP POLICY IF EXISTS "Documentos de ausência: o diretor vê" ON public.absence_documents;
DROP POLICY IF EXISTS "Períodos de ausência: o diretor gere" ON public.absence_periods;
DROP POLICY IF EXISTS "Períodos de ausência: o diretor vê" ON public.absence_periods;
DROP POLICY IF EXISTS "Ausências: o diretor apaga no seu departamento" ON public.absences;
DROP POLICY IF EXISTS "Ausências: o diretor junta no seu departamento" ON public.absences;
DROP POLICY IF EXISTS "Ausências: o diretor decide no seu departamento" ON public.absences;
DROP POLICY IF EXISTS "Ausências: o diretor vê o seu departamento" ON public.absences;
DROP POLICY IF EXISTS "Empresas: ver as do meu departamento" ON public.companies;
DROP POLICY IF EXISTS "Fichas: o diretor altera o seu departamento" ON public.employees;
DROP POLICY IF EXISTS "Fichas: o diretor vê o seu departamento" ON public.employees;
-- Só depois de fechar a regra de alteração: sem ela, este limite de campos deixa de fazer falta.
DROP TRIGGER IF EXISTS employees_director_columns_guard ON public.employees;
DROP FUNCTION IF EXISTS public.rz_employees_director_columns_guard();

CREATE OR REPLACE FUNCTION public.rz_my_team_employee_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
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
  SELECT t.id FROM team t WHERE t.id NOT IN (SELECT id FROM mine);
$$;

CREATE OR REPLACE FUNCTION public.org_department_leads()
RETURNS TABLE(employee_id uuid, department text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  WITH visible AS (SELECT p.employee_id FROM public.org_chart_people() p),
  positions AS (
    SELECT e.id AS employee_id, jp.id AS position_id, coalesce(d.name, e.department) AS department
      FROM public.employees e
      JOIN public.job_positions jp ON public.rz_norm(jp.name) = public.rz_norm(e.position)
      LEFT JOIN public.departments d ON d.id = jp.department_id
     WHERE e.is_active
    UNION
    SELECT e.id, x.position_id, d.name
      FROM public.employees e
      JOIN public.employee_extra_positions x ON x.employee_id = e.id
      JOIN public.job_positions jp ON jp.id = x.position_id
      JOIN public.departments d ON d.id = jp.department_id
     WHERE e.is_active
  )
  SELECT DISTINCT p.employee_id, p.department
    FROM positions p
    JOIN visible v ON v.employee_id = p.employee_id
    JOIN public.admin_groups g ON g.job_position_id = p.position_id AND g.is_active
   WHERE coalesce(btrim(p.department), '') <> ''
     AND EXISTS (SELECT 1 FROM public.admin_group_permissions ap
                  WHERE ap.group_id = g.id AND (ap.can_view OR ap.can_edit OR ap.can_execute));
$$;

DROP FUNCTION IF EXISTS public.rz_led_request_folders();
DROP FUNCTION IF EXISTS public.rz_team_employee_in_company(uuid, uuid);
DROP FUNCTION IF EXISTS public.rz_led_company_ids();
DROP FUNCTION IF EXISTS public.rz_led_ids_if(text, text, text);
DROP FUNCTION IF EXISTS public.rz_led_employee_ids();
DROP FUNCTION IF EXISTS public.rz_same_company_group(uuid, uuid);
DROP FUNCTION IF EXISTS public.rz_department_leads_all();
