-- Acessos e Pastas também para o perfil da função (admin_groups.job_position_id).
--
-- A lista de acessos (RLS de accesses) já usava rz_admin_company_ids(), que conta com o perfil da
-- função. O estado das caixas, a palavra-passe, as pastas atribuídas e os emails de departamento
-- usavam rz_is_company_admin(), que só conta a pertença de admin da empresa e o super admin: quem
-- tinha Acessos pelo perfil da função via a lista mas não o resto. Passam todos à mesma regra.

CREATE OR REPLACE FUNCTION public.mail_access_status()
 RETURNS TABLE(access_id uuid, account_id uuid, status text, last_error text, provider text, last_sync_at timestamp with time zone, members text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT m.access_id, m.id, m.status, m.last_error, m.provider, m.last_sync_at,
         coalesce(
           (SELECT array_agg(e.name ORDER BY e.name)
            FROM mail_account_members am
            JOIN employees e ON e.user_id = am.user_id
            WHERE am.account_id = m.id),
           '{}'
         )
  FROM mail_accounts m
  WHERE m.access_id IS NOT NULL
    AND (m.company_id = ANY (public.rz_admin_company_ids())
         OR (m.company_id IS NULL AND public.rz_is_super_admin()));
$function$;

CREATE OR REPLACE FUNCTION public.access_password(_access_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT COALESCE((
       SELECT a0.company_id = ANY (public.rz_admin_company_ids())
              OR (a0.company_id IS NULL AND public.rz_is_super_admin())
         FROM public.accesses a0 WHERE a0.id = _access_id), false) THEN
    RAISE EXCEPTION 'Sem acesso às palavras-passe' USING ERRCODE = '42501';
  END IF;
  RETURN (
    SELECT access_plain_password(a.password, a.password_encrypted)
    FROM accesses a WHERE a.id = _access_id
  );
END;
$function$;

DROP POLICY IF EXISTS "Pastas atribuídas: o admin da empresa gere" ON public.folder_assignments;
CREATE POLICY "Pastas atribuídas: o admin da empresa gere" ON public.folder_assignments
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.employees e
                  WHERE e.id = employee_id
                    AND e.company_id = ANY ((SELECT public.rz_admin_company_ids())::uuid[])))
  WITH CHECK (EXISTS (SELECT 1 FROM public.employees e
                       WHERE e.id = employee_id
                         AND e.company_id = ANY ((SELECT public.rz_admin_company_ids())::uuid[])));

DROP POLICY IF EXISTS "Emails de departamento: o admin da empresa gere" ON public.employee_department_emails;
CREATE POLICY "Emails de departamento: o admin da empresa gere" ON public.employee_department_emails
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.employees e
                  WHERE e.id = employee_id
                    AND e.company_id = ANY ((SELECT public.rz_admin_company_ids())::uuid[])))
  WITH CHECK (EXISTS (SELECT 1 FROM public.employees e
                       WHERE e.id = employee_id
                         AND e.company_id = ANY ((SELECT public.rz_admin_company_ids())::uuid[])));
