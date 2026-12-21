-- Rollback de 20261221120000_suporte_membros_inativos.sql: membros adicionados à mão voltam a contar
-- mesmo com a ficha inativa. Os tickets que a migração tirou a inativos ficam sem responsável
-- (estão em support_ticket_events, tipo 'unassigned', se for preciso repor algum).

SET LOCAL lock_timeout = '5s';

DROP TRIGGER IF EXISTS support_release_inactive_tickets ON public.employees;
DROP FUNCTION IF EXISTS public.support_release_inactive_tickets();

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

-- 3) A equipa de cada departamento: um membro vê a equipa toda e quem é só da ficha vê os membros, mesmo de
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


DROP FUNCTION IF EXISTS public.rz_account_is_active(uuid);
