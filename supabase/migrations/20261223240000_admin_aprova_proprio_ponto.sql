-- Realize 2.0 · Os administradores podem aprovar e corrigir o próprio ponto
-- (pedido do Thiago, 23/12/2026: «eles tbm podem aprovar seus proprios registos»).
--
-- Antes (20261006120000, secção 4): nenhum administrador podia aprovar, rejeitar ou alterar os
-- seus próprios registos de ponto; tinha de ser outro administrador.
-- Agora:
--   * o administrador da empresa do colaborador (rz_admin_of_employee, inclui o super admin)
--     aprova, rejeita, junta, altera e anula os seus próprios registos, como os de qualquer outro;
--   * quem só tem a permissão de editar o ponto (chefias, sem ser administrador) continua sem
--     poder decidir os seus: precisa de um administrador;
--   * cada alteração continua no histórico (time_clock_entry_history) com o nome de quem a fez.
-- O colaborador sem permissões continua como estava: só corrige as últimas 12 horas.
--
-- Reverter:
--   1. Repor time_clock_assert_not_self tal como está na secção 4 de
--      20261006120000_time_clock_remote_approval.sql.
--   2. Em time_clock_admin_review, tirar a linha «AND NOT public.rz_admin_of_employee(e.employee_id)»
--      e voltar a «Peça a outro administrador.» (a definição anterior completa fica em rollback no
--      registo desta migração).

-- Usada por time_clock_admin_create_entry, time_clock_admin_update_entry e
-- time_clock_admin_set_status, depois de confirmarem a permissão.
CREATE OR REPLACE FUNCTION public.time_clock_assert_not_self(_employee_id UUID)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.employees WHERE id = _employee_id AND user_id = auth.uid())
     AND NOT public.rz_admin_of_employee(_employee_id) THEN
    RAISE EXCEPTION 'Não pode alterar os seus próprios registos de ponto. Peça a um administrador.'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.time_clock_assert_not_self(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.time_clock_admin_review(
  _entry_ids UUID[],
  _decision TEXT,
  _reason TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _count INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM public.time_clock_entries t0 WHERE t0.id = ANY(_entry_ids) AND NOT (public.rz_admin_of_employee(t0.employee_id) OR (public.has_timeclock_permission(auth.uid(), 'execute', 'edit') AND public.rz_member_of_employee_company(t0.employee_id)))) THEN
    RAISE EXCEPTION 'Sem permissão para rever registos de ponto' USING ERRCODE = '42501';
  END IF;
  IF _decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Decisão inválida';
  END IF;
  IF _decision = 'reject' AND length(trim(COALESCE(_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Indique o motivo da rejeição';
  END IF;
  -- Os próprios registos: só o administrador da empresa os decide (as chefias não).
  IF EXISTS (
    SELECT 1
    FROM public.time_clock_entries e
    JOIN public.employees emp ON emp.id = e.employee_id
    WHERE e.id = ANY(_entry_ids) AND emp.user_id = auth.uid()
      AND NOT public.rz_admin_of_employee(e.employee_id)
  ) THEN
    RAISE EXCEPTION 'Não pode aprovar ou rejeitar os seus próprios registos. Peça a um administrador.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM set_config(
    'app.time_clock_reason',
    COALESCE(NULLIF(trim(COALESCE(_reason, '')), ''), 'Aprovado'),
    true
  );

  UPDATE public.time_clock_entries
  SET status = CASE WHEN _decision = 'approve' THEN 'valid' ELSE 'voided' END,
      updated_by = auth.uid()
  WHERE id = ANY(_entry_ids) AND status IN ('pending', 'flagged');
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END;
$$;
