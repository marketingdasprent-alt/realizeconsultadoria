-- Suporte: pessoas por departamento de suporte. Quem é membro de um departamento (ex.: Juliana em Marketing) trata
-- os tickets desse departamento sem ser administrador, e a equipa que aparece no ecrã é a do departamento.
-- Rollback: supabase/rollbacks/20261215150000_suporte_membros_departamento_rollback.sql
-- Ensaio:   supabase/tests/suporte_membros_departamento_ensaio.sql

SET LOCAL lock_timeout = '5s';

-- 1) Membros de cada departamento de suporte (a ligação por "departamento da ficha" continua a valer).
CREATE TABLE IF NOT EXISTS public.support_department_members (
  support_department_id uuid NOT NULL REFERENCES public.support_departments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (support_department_id, user_id)
);
CREATE INDEX IF NOT EXISTS support_department_members_user_idx
  ON public.support_department_members (user_id);
CREATE INDEX IF NOT EXISTS support_department_members_created_by_idx
  ON public.support_department_members (created_by) WHERE created_by IS NOT NULL;
ALTER TABLE public.support_department_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Suporte: ver membros" ON public.support_department_members;
CREATE POLICY "Suporte: ver membros" ON public.support_department_members
  FOR SELECT TO authenticated
  USING ((SELECT public.rz_is_platform_staff()) OR user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Suporte: gerir membros" ON public.support_department_members;
-- Só a equipa da plataforma gere (como support_departments e support_department_teams): a pertença é global.
CREATE POLICY "Suporte: gerir membros" ON public.support_department_members
  FOR ALL TO authenticated
  USING ((SELECT public.rz_is_platform_staff()))
  WITH CHECK ((SELECT public.rz_is_platform_staff()));
REVOKE ALL ON public.support_department_members FROM anon;
REVOKE ALL ON public.support_department_members FROM authenticated;
GRANT SELECT, INSERT, DELETE ON public.support_department_members TO authenticated;

-- 2) Os departamentos que a pessoa atende pela equipa: por departamento da ficha OU por ser membro.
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

-- 3) Elegibilidade de uma conta concreta: o ramo da equipa passa a incluir os membros.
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
REVOKE ALL ON FUNCTION public.rz_user_can_handle_ticket(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- 4) Quem pode ficar com o ticket: a equipa do departamento (membros + departamento da ficha). Só se o
--    departamento não tiver equipa é que entram os administradores da empresa.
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
REVOKE ALL ON FUNCTION public.support_ticket_assignees(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_ticket_assignees(uuid) TO authenticated;

-- 5) A equipa de cada departamento para o ecrã do suporte: quem o vê é administrador ou da equipa, e só vê
--    pessoas das suas empresas.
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
REVOKE ALL ON FUNCTION public.support_department_people() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_department_people() TO authenticated;

-- 6) Avisos (app + push) de ticket novo e resposta: também aos membros.
CREATE OR REPLACE FUNCTION public.notify_support_desk()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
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
    SELECT DISTINCT a.user_id FROM (
      SELECT e.user_id
      FROM support_department_teams t
      JOIN employees e ON e.department = t.department
      WHERE t.support_department_id = v_ticket.department_id
        AND e.user_id IS NOT NULL AND coalesce(e.is_active, true)
      UNION
      SELECT m.user_id
      FROM support_department_members m
      WHERE m.support_department_id = v_ticket.department_id
    ) a
    WHERE a.user_id IS DISTINCT FROM v_author
      -- só avisa quem pode mesmo tratar este ticket (empresa do ticket), nunca membros de outras empresas
      AND public.rz_user_can_handle_ticket(a.user_id, v_ticket.id)
  LOOP
    PERFORM rz_notify(v_agent, 'ticket', v_title, v_ticket.subject,
      '/colaborador/suporte-equipa?t=' || v_ticket.id, v_author);
  END LOOP;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;
