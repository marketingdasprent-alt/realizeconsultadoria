-- Quem é promovido a administrador de empresa ou a super admin passa a poder entrar na administração.
--
-- Problema (2/12/2026): promover um colaborador pela ficha da empresa (rz_add_company_admin) ou em
-- «Equipa da plataforma» (rz_add_super_admin) só escreve em company_memberships / platform_admins. A
-- conta continuava só com o papel 'employee' e account_switch_target('admin') exigia is_admin_account
-- (papel 'admin' ou grupo), por isso o botão para a administração não aparecia.
--
-- Decisão: NÃO dar o papel 'admin' a quem é só administrador de empresa. is_admin_account() / rz_is_admin() /
-- rz_is_platform_staff() abrem 17 regras de tabelas globais (system_settings, site_domains, departments,
-- notification_emails_*...); dar o papel a um administrador de empresa seria uma escalada entre empresas.
-- Em vez disso, a troca de área reconhece diretamente as duas promoções, que já mandam nos dados:
--   - pertença 'admin' ativa (a mesma regra de rz_my_admin_company_ids);
--   - super admin ativo (rz_is_super_admin_for).
-- MFA: a função switch-account chama isto com a chave de serviço (auth.uid() nulo), por isso aí o aal2 não
-- é exigido; já account_switch_targets() (o botão) corre com a sessão e exige-o. Não abre nada: o alvo é
-- sempre a própria conta, a sessão nova é aal1 e rz_is_super_admin()/get_admin_permissions continuam a
-- exigir aal2 (o MfaGate pede o código ao entrar na administração).
-- O front (accessService.getUserRole) passa a confirmar estas duas coisas antes de aceitar o papel
-- 'employee'. A ordem dos ramos mantém-se: papel/grupo, conta de admin ligada na ficha e só depois isto.

CREATE OR REPLACE FUNCTION public.account_switch_target(_user_id uuid, _to text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE _to
    WHEN 'admin' THEN COALESCE(
      CASE WHEN is_admin_account(_user_id) THEN _user_id END,
      (SELECT e.admin_user_id FROM employees e
        WHERE e.user_id = _user_id AND e.is_active AND e.admin_user_id IS NOT NULL
          AND is_admin_account(e.admin_user_id)
        LIMIT 1),
      CASE WHEN public.rz_is_super_admin_for(_user_id)
             OR EXISTS (SELECT 1 FROM company_memberships cm
                         WHERE cm.user_id = ANY (public.rz_identity_ids(_user_id))
                           AND cm.role = 'admin' AND cm.status = 'ativo')
           THEN _user_id END
    )
    WHEN 'workspace' THEN COALESCE(
      (SELECT e.user_id FROM employees e WHERE e.user_id = _user_id AND e.is_active LIMIT 1),
      (SELECT e.user_id FROM employees e
        WHERE e.admin_user_id = _user_id AND e.is_active AND e.user_id IS NOT NULL
        LIMIT 1)
    )
  END;
$function$;
