-- Acessos pelo perfil da função: ver as categorias e as empresas que administra.
--
-- access_categories só era legível pela equipa da plataforma: para os outros admins o join
-- access_categories(name) vinha nulo e nenhum acesso era reconhecido como email (ficha → Emails e
-- Acessos → Emails vazios). companies só mostrava as empresas com pertença (rz_my_company_ids), não
-- as que o perfil da função administra (rz_admin_company_ids). Só leitura; escrever continua igual.

DROP POLICY IF EXISTS "Categorias de acesso: os admins leem" ON public.access_categories;
CREATE POLICY "Categorias de acesso: os admins leem" ON public.access_categories
  FOR SELECT TO authenticated
  USING (cardinality((SELECT public.rz_admin_company_ids())) > 0);

DROP POLICY IF EXISTS "Empresas: ver as que administro" ON public.companies;
CREATE POLICY "Empresas: ver as que administro" ON public.companies
  FOR SELECT TO authenticated
  USING (id = ANY ((SELECT public.rz_admin_company_ids())::uuid[]));

-- Equipamentos: categorias (só leitura) e itens das atribuições (a mesma regra das atribuições).
DROP POLICY IF EXISTS "Categorias de equipamento: os admins leem" ON public.equipment_categories;
CREATE POLICY "Categorias de equipamento: os admins leem" ON public.equipment_categories
  FOR SELECT TO authenticated
  USING (cardinality((SELECT public.rz_admin_company_ids())) > 0);

DROP POLICY IF EXISTS "Itens de atribuição: o admin da empresa gere" ON public.assignment_items;
CREATE POLICY "Itens de atribuição: o admin da empresa gere" ON public.assignment_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.assignments a
                  WHERE a.id = assignment_id
                    AND a.company_id = ANY ((SELECT public.rz_admin_company_ids())::uuid[])))
  WITH CHECK (EXISTS (SELECT 1 FROM public.assignments a
                       WHERE a.id = assignment_id
                         AND a.company_id = ANY ((SELECT public.rz_admin_company_ids())::uuid[])));


-- mail-api (share-access, «Ligar»/«Testar no Webmail») corre com a chave de serviço: precisa de saber,
-- por id de utilizador, que empresas o perfil da função administra. Mesmo corpo que
-- rz_my_position_admin_company_ids(), com p_user em vez de auth.uid().
CREATE OR REPLACE FUNCTION public.rz_position_admin_company_ids_for(p_user uuid)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH my_positions AS (
    SELECT e.id AS employee_id, e.user_id, e.company_id, jp.id AS position_id
      FROM public.employees e
      JOIN public.job_positions jp ON public.rz_norm(jp.name) = public.rz_norm(e.position)
     WHERE p_user IS NOT NULL AND e.is_active
       AND e.user_id = ANY (public.rz_identity_ids(p_user))
    UNION
    SELECT e.id, e.user_id, e.company_id, x.position_id
      FROM public.employees e
      JOIN public.employee_extra_positions x ON x.employee_id = e.id
     WHERE p_user IS NOT NULL AND e.is_active
       AND e.user_id = ANY (public.rz_identity_ids(p_user))
  ),
  mine AS (
    SELECT DISTINCT g.id AS group_id, g.admin_scope, mp.company_id AS own_company
      FROM my_positions mp
      JOIN public.admin_groups g ON g.job_position_id = mp.position_id AND g.is_active
      JOIN public.admin_group_members m ON m.group_id = g.id AND m.user_id = mp.user_id
  ),
  result AS (
    SELECT c.id AS company_id
      FROM public.companies c
     WHERE EXISTS (SELECT 1 FROM mine mi WHERE mi.admin_scope = 'all')
    UNION
    SELECT mi.own_company FROM mine mi WHERE mi.admin_scope IN ('team', 'company', 'group')
    UNION
    SELECT other.company_id
      FROM mine mi
      JOIN public.company_group_members own
        ON own.company_id = mi.own_company AND own.status = 'ativo'
      JOIN public.company_group_members other
        ON other.group_id = own.group_id AND other.status = 'ativo'
     WHERE mi.admin_scope = 'group'
    UNION
    SELECT c.company_id
      FROM mine mi JOIN public.admin_group_companies c ON c.group_id = mi.group_id
     WHERE mi.admin_scope = 'custom'
    UNION
    SELECT cgm.company_id
      FROM mine mi
      JOIN public.admin_group_company_groups cg ON cg.group_id = mi.group_id
      JOIN public.company_group_members cgm
        ON cgm.group_id = cg.company_group_id AND cgm.status = 'ativo'
     WHERE mi.admin_scope = 'custom'
  )
  SELECT coalesce(array_agg(DISTINCT company_id), ARRAY[]::uuid[])
    FROM result WHERE company_id IS NOT NULL;
$function$;

REVOKE ALL ON FUNCTION public.rz_position_admin_company_ids_for(uuid) FROM PUBLIC, anon, authenticated;

-- Administra a empresa: pertença de admin, super admin ou perfil da função.
CREATE OR REPLACE FUNCTION public.rz_user_admins_company(p_user uuid, p_company uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT p_user IS NOT NULL AND p_company IS NOT NULL AND (
    public.rz_is_company_admin_for(p_user, p_company)
    OR p_company = ANY (public.rz_position_admin_company_ids_for(p_user))
  );
$function$;

REVOKE ALL ON FUNCTION public.rz_user_admins_company(uuid, uuid) FROM PUBLIC, anon, authenticated;
