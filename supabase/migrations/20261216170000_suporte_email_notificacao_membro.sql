-- Suporte: email de notificação de cada pessoa da equipa de um departamento, escolhido pelo administrador.
-- Vale para quem foi adicionado à mão e para quem entra pelo departamento da ficha (por isso é tabela própria).
-- Rollback: supabase/rollbacks/20261216170000_suporte_email_notificacao_membro_rollback.sql
-- ORDEM: aplicar antes de publicar as funções send-ticket-notification e send-ticket-reply-notification e o site.

SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.support_member_emails (
  support_department_id uuid NOT NULL REFERENCES public.support_departments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (
    length(email) <= 254
    AND email ~ '^[^@[:space:],;<>"]+@[^@[:space:],;<>"]+\.[^@[:space:],;<>"]+$'
  ),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (support_department_id, user_id)
);
CREATE INDEX IF NOT EXISTS support_member_emails_user_idx ON public.support_member_emails (user_id);
CREATE INDEX IF NOT EXISTS support_member_emails_updated_by_idx
  ON public.support_member_emails (updated_by) WHERE updated_by IS NOT NULL;
ALTER TABLE public.support_member_emails ENABLE ROW LEVEL SECURITY;

-- Como support_department_members: só a equipa da plataforma lê e escreve.
DROP POLICY IF EXISTS "Suporte: gerir emails dos membros" ON public.support_member_emails;
CREATE POLICY "Suporte: gerir emails dos membros" ON public.support_member_emails
  FOR ALL TO authenticated
  USING ((SELECT public.rz_is_platform_staff()))
  WITH CHECK ((SELECT public.rz_is_platform_staff()));
REVOKE ALL ON public.support_member_emails FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_member_emails TO authenticated;
GRANT ALL ON public.support_member_emails TO service_role;

-- Para que emails vai o aviso deste ticket. Só conta quem ainda é da equipa do departamento e pode tratar o
-- ticket (empresa do ticket); quem o abriu não recebe. Um email que sobre de quem já saiu nunca é usado.
CREATE OR REPLACE FUNCTION public.support_ticket_member_emails(p_ticket uuid)
RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT lower(me.email)
  FROM public.support_tickets st
  JOIN public.support_member_emails me ON me.support_department_id = st.department_id
  WHERE st.id = p_ticket
    AND (
      EXISTS (
        SELECT 1 FROM public.support_department_members m
        WHERE m.support_department_id = st.department_id AND m.user_id = me.user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.support_department_teams t
        JOIN public.employees e ON e.department = t.department
        WHERE t.support_department_id = st.department_id
          AND e.user_id = me.user_id AND coalesce(e.is_active, true)
      )
    )
    AND public.rz_user_can_handle_ticket(me.user_id, st.id);
$$;
REVOKE ALL ON FUNCTION public.support_ticket_member_emails(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.support_ticket_member_emails(uuid) TO service_role;
