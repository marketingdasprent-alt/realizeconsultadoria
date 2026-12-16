-- Desfaz 20261217100000_suporte_membro_trata_departamento: volta a exigir a empresa do ticket.
-- Os tickets que o gatilho já devolveu à fila ficam sem responsável (o histórico está em support_ticket_events).

SET LOCAL lock_timeout = '5s';

DROP TRIGGER IF EXISTS support_member_left ON public.support_department_members;
DROP FUNCTION IF EXISTS public.support_member_left();

CREATE OR REPLACE FUNCTION public.rz_support_desk_departments()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT t.support_department_id
  FROM support_department_teams t
  JOIN employees e ON e.department = t.department
  WHERE e.user_id = auth.uid() AND coalesce(e.is_active, true)
  UNION
  SELECT m.support_department_id
  FROM support_department_members m
  WHERE m.user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.rz_can_handle_ticket(p_ticket uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.rz_admin_of_ticket(p_ticket) OR EXISTS (
    SELECT 1 FROM public.support_tickets st
    WHERE st.id = p_ticket
      AND st.department_id IN (SELECT public.rz_support_desk_departments())
      AND NOT public.ticket_is_mine(st.id)
      AND st.company_id = ANY (public.rz_my_company_ids())
  );
$function$;

CREATE OR REPLACE FUNCTION public.rz_user_can_handle_ticket(p_user uuid, p_ticket uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT p_user IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.support_tickets st
    WHERE st.id = p_ticket
      AND coalesce((SELECT e.user_id FROM public.employees e WHERE e.id = st.employee_id), st.requester_user_id)
          IS DISTINCT FROM p_user
      AND (
        public.rz_is_company_admin_for(p_user, st.company_id)
        OR (
          st.department_id IN (
            SELECT t.support_department_id
            FROM public.support_department_teams t
            JOIN public.employees e ON e.department = t.department
            WHERE e.user_id = p_user AND coalesce(e.is_active, true)
            UNION
            SELECT m.support_department_id
            FROM public.support_department_members m
            WHERE m.user_id = p_user
          )
          AND EXISTS (
            SELECT 1 FROM public.company_memberships cm
            WHERE cm.company_id = st.company_id AND cm.status = 'ativo'
              AND cm.user_id = ANY (public.rz_identity_ids(p_user))
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.support_desk_tickets()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(jsonb_agg(
    to_jsonb(st)
      || jsonb_build_object(
        'employees', jsonb_build_object(
          'name', coalesce(e.name, st.requester_name),
          'email', coalesce(e.email, st.requester_email)),
        'companies', jsonb_build_object('name', c.name)
      )
    ORDER BY st.created_at DESC), '[]'::jsonb)
  FROM support_tickets st
  LEFT JOIN employees e ON e.id = st.employee_id
  LEFT JOIN companies c ON c.id = st.company_id
  WHERE st.department_id IN (SELECT public.rz_support_desk_departments())
    AND st.company_id = ANY (public.rz_my_company_ids())
    AND coalesce(e.user_id, st.requester_user_id, '00000000-0000-0000-0000-000000000000'::uuid)
        <> auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.support_ticket_assignees(p_ticket uuid)
RETURNS TABLE (user_id uuid, name text, avatar_path text, open_count integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.rz_can_handle_ticket(p_ticket) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  WITH t AS (SELECT st.company_id, st.department_id FROM public.support_tickets st WHERE st.id = p_ticket),
  team AS (
    SELECT m.user_id AS uid
    FROM t JOIN public.support_department_members m ON m.support_department_id = t.department_id
    UNION
    SELECT e.user_id
    FROM t
    JOIN public.support_department_teams d ON d.support_department_id = t.department_id
    JOIN public.employees e ON e.department = d.department
    WHERE e.user_id IS NOT NULL AND coalesce(e.is_active, true)
  ),
  cand AS (
    SELECT tm.uid FROM team tm
    UNION
    SELECT cm.user_id
    FROM t JOIN public.company_memberships cm
      ON cm.company_id = t.company_id AND cm.role = 'admin' AND cm.status = 'ativo'
    WHERE NOT EXISTS (SELECT 1 FROM team tm WHERE public.rz_user_can_handle_ticket(tm.uid, p_ticket))
  )
  SELECT c.uid, public.rz_person_name(c.uid), up.avatar_path,
         (SELECT count(*)::int FROM public.support_tickets x
           WHERE x.assignee_user_id = c.uid AND x.company_id = (SELECT t2.company_id FROM t t2)
              AND x.status NOT IN ('resolved', 'closed'))
  FROM cand c
  LEFT JOIN public.user_profiles up ON up.user_id = c.uid
  WHERE c.uid IS NOT NULL AND public.rz_user_can_handle_ticket(c.uid, p_ticket)
  ORDER BY public.rz_person_name(c.uid);
END;
$$;

CREATE OR REPLACE FUNCTION public.support_department_people()
RETURNS TABLE (support_department_id uuid, user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT x.sd, x.uid
  FROM (
    SELECT m.support_department_id AS sd, m.user_id AS uid
    FROM public.support_department_members m
    UNION
    SELECT d.support_department_id, e.user_id
    FROM public.support_department_teams d
    JOIN public.employees e ON e.department = d.department
    WHERE e.user_id IS NOT NULL AND coalesce(e.is_active, true)
  ) x
  WHERE auth.uid() IS NOT NULL
    AND (
      public.rz_is_admin()
      OR EXISTS (
        SELECT 1 FROM public.company_memberships me
        WHERE me.user_id = ANY (public.rz_identity_ids(auth.uid()))
          AND me.role = 'admin' AND me.status = 'ativo'
      )
      OR x.sd IN (SELECT public.rz_support_desk_departments())
    )
    AND EXISTS (
      SELECT 1 FROM public.company_memberships cm
      WHERE cm.user_id = ANY (public.rz_identity_ids(x.uid)) AND cm.status = 'ativo'
        AND cm.company_id = ANY (public.rz_my_company_ids())
    );
$$;

CREATE OR REPLACE FUNCTION public.support_people(p_users uuid[])
RETURNS TABLE (user_id uuid, name text, avatar_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT x.uid, public.rz_person_name(x.uid), up.avatar_path
  FROM (SELECT DISTINCT u AS uid FROM unnest(p_users[1:50]) AS u WHERE u IS NOT NULL) x
  LEFT JOIN public.user_profiles up ON up.user_id = x.uid
  WHERE auth.uid() IS NOT NULL
    AND (
      public.rz_is_super_admin()
      OR EXISTS (
        SELECT 1 FROM public.company_memberships cm
        WHERE cm.user_id = ANY (public.rz_identity_ids(x.uid)) AND cm.status = 'ativo'
          AND cm.company_id = ANY (public.rz_my_company_ids())
          AND (
            public.rz_is_company_admin_for(auth.uid(), cm.company_id)
            OR EXISTS (SELECT 1 FROM public.rz_support_desk_departments())
          )
      )
      OR EXISTS (
        SELECT 1 FROM public.support_tickets st
        WHERE (st.requester_user_id = auth.uid()
               OR st.employee_id IN (SELECT e.id FROM public.employees e WHERE e.user_id = auth.uid()))
          AND (st.assignee_user_id = x.uid
               OR EXISTS (SELECT 1 FROM public.support_ticket_replies r
                           WHERE r.ticket_id = st.id AND r.user_id = x.uid AND r.sender_role <> 'employee'))
      )
    );
$$;

DROP FUNCTION IF EXISTS public.rz_is_support_member(uuid, uuid);
