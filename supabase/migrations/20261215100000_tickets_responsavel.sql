-- Tickets de suporte: responsável por ticket (0 ou 1), histórico de atribuições e nome/foto de quem responde.
-- Rollback: supabase/rollbacks/20261215100000_tickets_responsavel_rollback.sql
-- Ensaio:   supabase/tests/tickets_responsavel_ensaio.sql

-- Não esperar por bloqueios longos em produção: falha depressa em vez de parar o suporte.
SET LOCAL lock_timeout = '5s';

-- 1) Colunas novas. O responsável sai do ticket se a conta for apagada (SET NULL).
ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS assignee_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_at timestamptz,
  ADD COLUMN IF NOT EXISTS assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS support_tickets_assignee_idx
  ON public.support_tickets (assignee_user_id) WHERE assignee_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS support_tickets_assigned_by_idx
  ON public.support_tickets (assigned_by) WHERE assigned_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS support_ticket_replies_ticket_idx
  ON public.support_ticket_replies (ticket_id, created_at);
CREATE INDEX IF NOT EXISTS support_tickets_employee_idx
  ON public.support_tickets (employee_id);

-- 2) Histórico de atribuições (sem FK nas contas: o registo sobrevive a quem sai).
CREATE TABLE IF NOT EXISTS public.support_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('assigned', 'unassigned')),
  actor_id uuid,
  from_user uuid,
  to_user uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_ticket_events_ticket_idx
  ON public.support_ticket_events (ticket_id, created_at);
ALTER TABLE public.support_ticket_events ENABLE ROW LEVEL SECURITY;

-- Quem trata o ticket vê tudo; o dono do ticket vê só eventos de atribuição.
DROP POLICY IF EXISTS "Suporte: equipa vê eventos" ON public.support_ticket_events;
CREATE POLICY "Suporte: equipa vê eventos" ON public.support_ticket_events
  FOR SELECT TO authenticated USING (public.rz_can_handle_ticket(ticket_id));
DROP POLICY IF EXISTS "Suporte: dono vê atribuições" ON public.support_ticket_events;
CREATE POLICY "Suporte: dono vê atribuições" ON public.support_ticket_events
  FOR SELECT TO authenticated
  USING (type IN ('assigned', 'unassigned') AND public.ticket_is_mine(ticket_id));
REVOKE ALL ON public.support_ticket_events FROM anon, authenticated;
GRANT SELECT ON public.support_ticket_events TO authenticated;

-- 3) Elegibilidade de uma conta concreta (espelha rz_can_handle_ticket para p_user, sem o dono do ticket).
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

-- 4) Guarda: só admin/equipa elegível fica responsável; assigned_* não se escrevem à mão.
CREATE OR REPLACE FUNCTION public.support_ticket_assign_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.assignee_user_id := NULL;
    NEW.assigned_at := NULL;
    NEW.assigned_by := NULL;
    RETURN NEW;
  END IF;

  IF NEW.assignee_user_id IS NOT DISTINCT FROM OLD.assignee_user_id THEN
    NEW.assigned_at := OLD.assigned_at;
    -- NULL passa: é o ON DELETE SET NULL da conta apagada; qualquer outro valor volta ao original.
    IF NEW.assigned_by IS NOT NULL THEN
      NEW.assigned_by := OLD.assigned_by;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.assignee_user_id IS NOT NULL
     AND NOT public.rz_user_can_handle_ticket(NEW.assignee_user_id, NEW.id) THEN
    RAISE EXCEPTION 'O responsável tem de ser administrador ou da equipa deste departamento'
      USING ERRCODE = '23514';
  END IF;

  IF auth.uid() IS NULL AND coalesce(current_setting('rz.ticket_backfill', true), '') = '1' THEN
    RETURN NEW; -- cópia inicial: mantém o assigned_at indicado, sem autor
  END IF;
  NEW.assigned_at := CASE WHEN NEW.assignee_user_id IS NULL THEN NULL ELSE now() END;
  NEW.assigned_by := CASE WHEN NEW.assignee_user_id IS NULL THEN NULL ELSE auth.uid() END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.support_ticket_assign_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS support_ticket_assign_guard ON public.support_tickets;
CREATE TRIGGER support_ticket_assign_guard
  BEFORE INSERT OR UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.support_ticket_assign_guard();

-- 5) Evento + aviso ao novo responsável.
CREATE OR REPLACE FUNCTION public.support_ticket_assign_log()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL AND coalesce(current_setting('rz.ticket_backfill', true), '') = '1' THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.support_ticket_events (ticket_id, type, actor_id, from_user, to_user)
  VALUES (NEW.id,
          CASE WHEN NEW.assignee_user_id IS NULL THEN 'unassigned' ELSE 'assigned' END,
          auth.uid(), OLD.assignee_user_id, NEW.assignee_user_id);
  IF NEW.assignee_user_id IS NOT NULL THEN
    BEGIN
      PERFORM public.rz_notify(
        NEW.assignee_user_id, 'ticket', 'Ticket atribuído a si', NEW.subject,
        CASE WHEN public.rz_is_company_admin_for(NEW.assignee_user_id, NEW.company_id)
             THEN '/admin/suporte?t=' || NEW.id
             ELSE '/colaborador/suporte-equipa?t=' || NEW.id END,
        auth.uid());
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'support_ticket_assign_log: aviso não enviado (%)', SQLERRM;
    END;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.support_ticket_assign_log() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS support_ticket_assign_log ON public.support_tickets;
CREATE TRIGGER support_ticket_assign_log
  AFTER UPDATE OF assignee_user_id ON public.support_tickets
  FOR EACH ROW WHEN (OLD.assignee_user_id IS DISTINCT FROM NEW.assignee_user_id)
  EXECUTE FUNCTION public.support_ticket_assign_log();

-- 6) Quem responde primeiro a um ticket sem responsável fica com ele.
CREATE OR REPLACE FUNCTION public.support_ticket_auto_assign()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF coalesce(NEW.sender_role, '') <> 'employee' THEN
    UPDATE public.support_tickets
       SET assignee_user_id = NEW.user_id
     WHERE id = NEW.ticket_id AND assignee_user_id IS NULL
       AND status NOT IN ('resolved', 'closed'); -- um ticket fechado não ganha responsável
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'support_ticket_auto_assign: %', SQLERRM;
  RETURN NEW; -- nunca bloquear uma resposta por causa da atribuição
END;
$$;
REVOKE ALL ON FUNCTION public.support_ticket_auto_assign() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS support_ticket_auto_assign ON public.support_ticket_replies;
CREATE TRIGGER support_ticket_auto_assign
  AFTER INSERT ON public.support_ticket_replies
  FOR EACH ROW EXECUTE FUNCTION public.support_ticket_auto_assign();

-- 7) Atribuir / passar / retirar. p_user NULL retira o responsável.
CREATE OR REPLACE FUNCTION public.rz_assign_ticket(p_ticket uuid, p_user uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.rz_can_handle_ticket(p_ticket) THEN
    RAISE EXCEPTION 'Sem permissão para atribuir este ticket' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.support_tickets WHERE id = p_ticket FOR UPDATE;
  UPDATE public.support_tickets SET assignee_user_id = p_user WHERE id = p_ticket;
END;
$$;
REVOKE ALL ON FUNCTION public.rz_assign_ticket(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rz_assign_ticket(uuid, uuid) TO authenticated;

-- 8) Quem pode ficar com o ticket (admins da empresa + equipa do departamento), com a carga atual.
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

-- 9) Nome e foto de quem responde, sem abrir employees: contas da mesma empresa de quem trata tickets (admin/equipa), ou quem
--    atende/respondeu a tickets do próprio chamador (clientes de fora e colaboradores veem o seu suporte).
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
REVOKE ALL ON FUNCTION public.support_people(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.support_people(uuid[]) TO authenticated;

-- 10) Cópia inicial: tickets em aberto ficam com quem lhes respondeu por último (se ainda os puder tratar).
ALTER TABLE public.support_tickets DISABLE TRIGGER update_support_tickets_updated_at; -- a cópia não mexe na data dos tickets
DO $$
BEGIN
  PERFORM set_config('rz.ticket_backfill', '1', true);
  UPDATE public.support_tickets st
     SET assignee_user_id = x.user_id, assigned_at = x.created_at
    FROM (
      SELECT DISTINCT ON (r.ticket_id) r.ticket_id, r.user_id, r.created_at
        FROM public.support_ticket_replies r
       WHERE r.sender_role <> 'employee'
       ORDER BY r.ticket_id, r.created_at DESC
    ) x
   WHERE x.ticket_id = st.id
     AND st.assignee_user_id IS NULL
     AND st.status NOT IN ('resolved', 'closed')
     AND public.rz_user_can_handle_ticket(x.user_id, st.id);
  PERFORM set_config('rz.ticket_backfill', '', true);
END
$$;
ALTER TABLE public.support_tickets ENABLE TRIGGER update_support_tickets_updated_at;

-- 11) Garantia final: o trigger de updated_at tem de ficar ligado (a transação inteira falha se não ficar).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.support_tickets'::regclass
       AND tgname = 'update_support_tickets_updated_at'
       AND tgenabled <> 'O'
  ) THEN
    RAISE EXCEPTION 'update_support_tickets_updated_at ficou desligado';
  END IF;
END
$$;
