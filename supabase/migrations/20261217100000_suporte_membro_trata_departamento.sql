-- Suporte: ser membro de um departamento chega para ver e responder aos tickets desse departamento, seja qual
-- for a empresa do ticket (até aqui era preciso pertencer também à empresa, e faltavam tickets na fila).
-- Só conta quem foi adicionado em support_department_members, que só a equipa da plataforma gere. A ligação pelo
-- departamento da ficha (texto livre que o admin de cada empresa edita) continua limitada às empresas da pessoa.
-- Rollback: supabase/rollbacks/20261217100000_suporte_membro_trata_departamento_rollback.sql

SET LOCAL lock_timeout = '5s';

-- 1) Foi adicionada ao departamento? (conta de colaborador e conta de admin ligada são a mesma pessoa)
CREATE OR REPLACE FUNCTION public.rz_is_support_member(p_user uuid, p_department uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.support_department_members m
    WHERE m.support_department_id = p_department
      AND m.user_id = ANY (public.rz_identity_ids(p_user))
  );
$$;
REVOKE ALL ON FUNCTION public.rz_is_support_member(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- 2) Os departamentos que a pessoa atende.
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
  WHERE m.user_id = ANY (public.rz_identity_ids(auth.uid()));
$$;

-- 3) Pode tratar o ticket (usada pelas regras de tickets, respostas, anexos, ficheiros e nota interna).
CREATE OR REPLACE FUNCTION public.rz_can_handle_ticket(p_ticket uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT public.rz_admin_of_ticket(p_ticket) OR EXISTS (
    SELECT 1 FROM public.support_tickets st
    WHERE st.id = p_ticket
      AND NOT public.ticket_is_mine(st.id)
      AND (
        public.rz_is_support_member(auth.uid(), st.department_id)
        OR (
          st.department_id IN (SELECT public.rz_support_desk_departments())
          AND st.company_id = ANY (public.rz_my_company_ids())
        )
      )
  );
$$;

-- 4) O mesmo para uma conta concreta (responsável, avisos e emails).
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
        OR public.rz_is_support_member(p_user, st.department_id)
        OR (
          st.department_id IN (
            SELECT t.support_department_id
            FROM public.support_department_teams t
            JOIN public.employees e ON e.department = t.department
            WHERE e.user_id = p_user AND coalesce(e.is_active, true)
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
REVOKE ALL ON FUNCTION public.rz_user_can_handle_ticket(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- 5) A fila: os tickets dos departamentos da pessoa, menos os que ela própria abriu.
CREATE OR REPLACE FUNCTION public.support_desk_tickets()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT coalesce(jsonb_agg(
    to_jsonb(st)
      || jsonb_build_object(
        'employees', jsonb_build_object(
          'name', coalesce(e.name, st.requester_name),
          'email', coalesce(e.email, st.requester_email),
          'user_id', e.user_id),
        'companies', jsonb_build_object('name', c.name)
      )
    ORDER BY st.created_at DESC), '[]'::jsonb)
  FROM support_tickets st
  LEFT JOIN employees e ON e.id = st.employee_id
  LEFT JOIN companies c ON c.id = st.company_id
  WHERE (
      public.rz_is_support_member(auth.uid(), st.department_id)
      OR (
        st.department_id IN (SELECT public.rz_support_desk_departments())
        AND st.company_id = ANY (public.rz_my_company_ids())
      )
    )
    AND coalesce(e.user_id, st.requester_user_id, '00000000-0000-0000-0000-000000000000'::uuid)
        <> auth.uid();
$$;
REVOKE ALL ON FUNCTION public.support_desk_tickets() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.support_desk_tickets() TO authenticated;

-- 6) A quem se pode passar o ticket: igual, mas a carga de cada pessoa conta todo o departamento.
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
           WHERE x.assignee_user_id = c.uid
             AND x.department_id IS NOT DISTINCT FROM (SELECT t2.department_id FROM t t2)
             AND x.status NOT IN ('resolved', 'closed'))
  FROM cand c
  LEFT JOIN public.user_profiles up ON up.user_id = c.uid
  WHERE c.uid IS NOT NULL AND public.rz_user_can_handle_ticket(c.uid, p_ticket)
  ORDER BY public.rz_person_name(c.uid);
END;
$$;
REVOKE ALL ON FUNCTION public.support_ticket_assignees(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_ticket_assignees(uuid) TO authenticated;

-- 7) A equipa de cada departamento: um membro vê a equipa toda e quem é só da ficha vê os membros, mesmo de
--    empresas diferentes (são eles que tratam os mesmos tickets).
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
    AND (
      EXISTS (
        SELECT 1 FROM public.company_memberships cm
        WHERE cm.user_id = ANY (public.rz_identity_ids(x.uid)) AND cm.status = 'ativo'
          AND cm.company_id = ANY (public.rz_my_company_ids())
      )
      OR public.rz_is_support_member(auth.uid(), x.sd)
      OR (x.sd IN (SELECT public.rz_support_desk_departments()) AND public.rz_is_support_member(x.uid, x.sd))
    );
$$;
REVOKE ALL ON FUNCTION public.support_department_people() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_department_people() TO authenticated;

-- 8) Nome e foto de quem responde: também os colegas do mesmo departamento de suporte e quem já respondeu
--    (ou tem) tickets desse departamento.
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
        SELECT 1 FROM public.rz_support_desk_departments() AS d(id)
        WHERE public.rz_is_support_member(x.uid, d.id)
           OR (public.rz_is_support_member(auth.uid(), d.id) AND (
                EXISTS (
                  SELECT 1 FROM public.support_department_teams t
                  JOIN public.employees e ON e.department = t.department
                  WHERE t.support_department_id = d.id AND e.user_id = x.uid AND coalesce(e.is_active, true)
                )
                OR EXISTS (
                  SELECT 1 FROM public.support_tickets st
                  WHERE st.department_id = d.id
                    AND (st.assignee_user_id = x.uid
                         OR EXISTS (SELECT 1 FROM public.support_ticket_replies r
                                     WHERE r.ticket_id = st.id AND r.user_id = x.uid
                                       AND r.sender_role <> 'employee'))
                )
           ))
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
REVOKE ALL ON FUNCTION public.support_people(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_people(uuid[]) TO authenticated;

-- 9) Cada pessoa só vê os seus tickets e os que não têm ninguém. Por isso, quem sai do departamento devolve os
--    tickets em aberto: ficam sem responsável, à vista da equipa, em vez de presos a quem já não os vê.
CREATE OR REPLACE FUNCTION public.support_member_left()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  -- A conta ligada (admin e colaborador da mesma pessoa) ainda é membro: não saiu.
  IF public.rz_is_support_member(OLD.user_id, OLD.support_department_id) THEN
    RETURN OLD;
  END IF;
  -- O histórico do ticket fica registado por support_ticket_assign_log.
  UPDATE public.support_tickets st
     SET assignee_user_id = NULL
   WHERE st.department_id = OLD.support_department_id
     AND st.assignee_user_id = ANY (public.rz_identity_ids(OLD.user_id))
     AND st.status NOT IN ('resolved', 'closed')
     -- continua na equipa pela ficha, nas empresas onde pertence
     AND NOT EXISTS (
       SELECT 1
       FROM public.support_department_teams t
       JOIN public.employees e ON e.department = t.department
       JOIN public.company_memberships cm
         ON cm.user_id = ANY (public.rz_identity_ids(OLD.user_id))
        AND cm.company_id = st.company_id AND cm.status = 'ativo'
       WHERE t.support_department_id = OLD.support_department_id
         AND e.user_id = OLD.user_id AND coalesce(e.is_active, true)
     );
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.support_member_left() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS support_member_left ON public.support_department_members;
CREATE TRIGGER support_member_left
  AFTER DELETE ON public.support_department_members
  FOR EACH ROW EXECUTE FUNCTION public.support_member_left();
