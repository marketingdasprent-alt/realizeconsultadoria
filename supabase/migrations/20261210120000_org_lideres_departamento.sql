-- Coroa do organograma pelas funções (pedido do Thiago, mensagem 3149): lidera um departamento quem
-- tem uma função (principal ou adicional) com a «Permissão de admin» ligada e com permissões, no
-- departamento dessa função. Só para as pessoas que o organograma já mostra (org_chart_people).
-- Reversão: DROP FUNCTION public.org_department_leads();

CREATE OR REPLACE FUNCTION public.org_department_leads()
RETURNS TABLE (employee_id uuid, department text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

REVOKE ALL ON FUNCTION public.org_department_leads() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.org_department_leads() TO authenticated;
