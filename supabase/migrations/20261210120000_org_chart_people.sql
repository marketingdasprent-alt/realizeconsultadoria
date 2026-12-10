-- Organograma do grupo: quem não escolhe empresas no menu vê a própria empresa e as empresas
-- que estão num grupo ativo com ela (as mesmas do chat, chat_group_company_ids).
--
-- Só dados profissionais: nome, cargo, departamento, empresa e chefia (responsável direto).
-- Sem email, telefone nem dados de RH. Uma linha por ficha ativa com conta.
--
-- Reversão: DROP FUNCTION IF EXISTS public.org_chart_people();

CREATE OR REPLACE FUNCTION public.org_chart_people()
RETURNS TABLE(user_id uuid, employee_id uuid, name text, "position" text, department text,
              company_id uuid, company_name text, manager_employee_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH me AS (
    SELECT e.company_id FROM employees e
    WHERE e.user_id = auth.uid() AND e.is_active
    ORDER BY e.created_at, e.id LIMIT 1
  )
  SELECT e.user_id, e.id, e.name, e.position, e.department, e.company_id, c.name, e.manager_id
  FROM employees e
  JOIN companies c ON c.id = e.company_id
  CROSS JOIN me
  WHERE e.is_active
    AND e.user_id IS NOT NULL
    AND (e.company_id = me.company_id
         OR e.company_id = ANY (public.chat_group_company_ids()))
  ORDER BY c.name, e.name;
$$;

REVOKE ALL ON FUNCTION public.org_chart_people() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.org_chart_people() TO authenticated;
