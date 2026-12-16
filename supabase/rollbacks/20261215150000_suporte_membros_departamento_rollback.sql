-- Rollback de 20261215150000_suporte_membros_departamento.sql.
-- Repõe as quatro funções à versão anterior (equipa só pelo departamento da ficha; admins sempre candidatos)
-- e apaga a tabela de membros. Quem só tratava tickets por ser membro deixa de os ver. Tickets e respostas ficam.
-- Tickets cujo responsável era só membro ficam com esse responsável até alguém os passar a outra pessoa.
-- Atenção: o ecrã do suporte chama support_department_people(); aplicar este rollback só com o front-end anterior.

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.rz_support_desk_departments()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT DISTINCT t.support_department_id
  FROM support_department_teams t
  JOIN employees e ON e.department = t.department
  WHERE e.user_id = auth.uid() AND coalesce(e.is_active, true);
$$;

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
  cand AS (
    SELECT cm.user_id AS uid
    FROM t JOIN public.company_memberships cm
      ON cm.company_id = t.company_id AND cm.role = 'admin' AND cm.status = 'ativo'
    UNION
    SELECT e.user_id
    FROM t
    JOIN public.support_department_teams d ON d.support_department_id = t.department_id
    JOIN public.employees e ON e.department = d.department
    WHERE e.user_id IS NOT NULL AND coalesce(e.is_active, true)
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
REVOKE ALL ON FUNCTION public.support_ticket_assignees(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_ticket_assignees(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_support_desk()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_ticket support_tickets%ROWTYPE;
  v_author uuid;
  v_title text;
  v_agent uuid;
BEGIN
  IF TG_TABLE_NAME = 'support_tickets' THEN
    v_ticket := NEW;
    v_title := 'Novo ticket de suporte';
  ELSE
    IF coalesce(NEW.sender_role, '') <> 'employee' THEN RETURN NEW; END IF;
    SELECT * INTO v_ticket FROM support_tickets WHERE id = NEW.ticket_id;
    v_title := 'Nova resposta num ticket';
  END IF;
  v_author := coalesce(
    (SELECT e.user_id FROM employees e WHERE e.id = v_ticket.employee_id),
    v_ticket.requester_user_id);
  FOR v_agent IN
    SELECT DISTINCT e.user_id
    FROM support_department_teams t
    JOIN employees e ON e.department = t.department
    WHERE t.support_department_id = v_ticket.department_id
      AND e.user_id IS NOT NULL AND coalesce(e.is_active, true)
      AND e.user_id IS DISTINCT FROM v_author
  LOOP
    PERFORM rz_notify(v_agent, 'ticket', v_title, v_ticket.subject,
      '/colaborador/suporte-equipa?t=' || v_ticket.id, v_author);
  END LOOP;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.support_department_people();
DROP TABLE IF EXISTS public.support_department_members;

COMMIT;
