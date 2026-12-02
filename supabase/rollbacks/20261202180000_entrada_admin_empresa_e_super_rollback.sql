-- Rollback de 20261202180000_entrada_admin_empresa_e_super.sql: volta à definição anterior de
-- account_switch_target (só papel 'admin', grupo de admin ou conta de admin ligada na ficha).
-- Não mexe em dados. Depois disto, administradores de empresa que só têm o papel 'employee' deixam de
-- ter o botão para a administração (como antes).

CREATE OR REPLACE FUNCTION public.account_switch_target(_user_id uuid, _to text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE _to
    WHEN 'admin' THEN COALESCE(
      CASE WHEN is_admin_account(_user_id) THEN _user_id END,
      (SELECT e.admin_user_id FROM employees e
        WHERE e.user_id = _user_id AND e.is_active AND e.admin_user_id IS NOT NULL
          AND is_admin_account(e.admin_user_id)
        LIMIT 1)
    )
    WHEN 'workspace' THEN COALESCE(
      (SELECT e.user_id FROM employees e WHERE e.user_id = _user_id AND e.is_active LIMIT 1),
      (SELECT e.user_id FROM employees e
        WHERE e.admin_user_id = _user_id AND e.is_active AND e.user_id IS NOT NULL
        LIMIT 1)
    )
  END;
$function$;
