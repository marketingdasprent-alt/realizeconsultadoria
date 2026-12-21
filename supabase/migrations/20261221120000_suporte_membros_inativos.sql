-- Suporte: quem foi desativado (ficha de colaborador inativa) deixa de atender tickets.
-- A ligação pela ficha já filtrava is_active; faltava quem foi adicionado à mão ao departamento
-- (support_department_members): continuava a ver a fila e a poder receber tickets.
-- Contas sem ficha (admins) continuam a contar. A conta de admin ligada a uma ficha (admin_user_id) é a
-- mesma pessoa: segue o estado da ficha. A linha de membro não é apagada: se a pessoa voltar a ficar
-- ativa, volta a atender (e também se a ficha inativa for apagada: a conta passa a não ter ficha).
-- Os tickets em aberto de quem é desativado ficam sem responsável, à vista da equipa.
-- Rollback: supabase/rollbacks/20261221120000_suporte_membros_inativos_rollback.sql

SET LOCAL lock_timeout = '5s';

-- 1) A conta está ativa? Conta de colaborador ou de admin ligada à ficha; sem ficha conta como ativa;
--    com fichas, basta uma ativa.
CREATE OR REPLACE FUNCTION public.rz_account_is_active(p_user uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT NOT EXISTS (
           SELECT 1 FROM public.employees e WHERE e.user_id = p_user OR e.admin_user_id = p_user
         )
      OR EXISTS (
        SELECT 1 FROM public.employees e
        WHERE (e.user_id = p_user OR e.admin_user_id = p_user) AND coalesce(e.is_active, true)
      );
$$;
REVOKE ALL ON FUNCTION public.rz_account_is_active(uuid) FROM PUBLIC, anon, authenticated;

-- 2) Membro adicionado à mão: só conta se estiver ativo. Passa para a fila, as regras de tickets,
--    a lista de responsáveis (support_ticket_assignees) e rz_user_can_handle_ticket.
CREATE OR REPLACE FUNCTION public.rz_is_support_member(p_user uuid, p_department uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.support_department_members m
    WHERE m.support_department_id = p_department
      AND m.user_id = ANY (public.rz_identity_ids(p_user))
      AND public.rz_account_is_active(m.user_id)
  );
$$;
REVOKE ALL ON FUNCTION public.rz_is_support_member(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- 3) Os departamentos que a pessoa atende (igual, sem membros inativos).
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
  WHERE m.user_id = ANY (public.rz_identity_ids(auth.uid()))
    AND public.rz_account_is_active(m.user_id);
$$;

-- 4) A equipa de cada departamento: os membros inativos saem da lista.
CREATE OR REPLACE FUNCTION public.support_department_people()
RETURNS TABLE (support_department_id uuid, user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT x.sd, x.uid
  FROM (
    SELECT m.support_department_id AS sd, m.user_id AS uid
    FROM public.support_department_members m
    WHERE public.rz_account_is_active(m.user_id)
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

-- 5) Desativar uma ficha devolve à equipa os tickets em aberto que a pessoa já não pode tratar.
--    (O histórico fica registado por support_ticket_assign_log.)
CREATE OR REPLACE FUNCTION public.support_release_inactive_tickets()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.support_tickets st
     SET assignee_user_id = NULL
   WHERE st.assignee_user_id = ANY (public.rz_identity_ids(NEW.user_id))
     AND st.status NOT IN ('resolved', 'closed')
     AND NOT public.rz_user_can_handle_ticket(st.assignee_user_id, st.id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.support_release_inactive_tickets() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS support_release_inactive_tickets ON public.employees;
CREATE TRIGGER support_release_inactive_tickets
  AFTER UPDATE OF is_active ON public.employees
  FOR EACH ROW
  WHEN (OLD.is_active IS DISTINCT FROM NEW.is_active AND NOT coalesce(NEW.is_active, true)
        AND NEW.user_id IS NOT NULL)
  EXECUTE FUNCTION public.support_release_inactive_tickets();

-- 6) Quem já está inativo hoje: os tickets em aberto que já não pode tratar voltam à equipa.
UPDATE public.support_tickets st
   SET assignee_user_id = NULL
 WHERE st.assignee_user_id IS NOT NULL
   AND st.status NOT IN ('resolved', 'closed')
   AND NOT public.rz_account_is_active(st.assignee_user_id)
   AND NOT public.rz_user_can_handle_ticket(st.assignee_user_id, st.id);
