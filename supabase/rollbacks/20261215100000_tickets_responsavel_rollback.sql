-- Rollback de 20261215100000_tickets_responsavel.sql.
-- Apaga o responsável dos tickets, o histórico de atribuições e as funções novas. Não mexe em tickets,
-- respostas nem estados. Os avisos "Ticket atribuído a si" já enviados ficam nas notificações.

DROP TRIGGER IF EXISTS support_ticket_auto_assign ON public.support_ticket_replies;
DROP TRIGGER IF EXISTS support_ticket_assign_log ON public.support_tickets;
DROP TRIGGER IF EXISTS support_ticket_assign_guard ON public.support_tickets;

DROP FUNCTION IF EXISTS public.support_people(uuid[]);
DROP FUNCTION IF EXISTS public.support_ticket_assignees(uuid);
DROP FUNCTION IF EXISTS public.rz_assign_ticket(uuid, uuid);
DROP FUNCTION IF EXISTS public.support_ticket_auto_assign();
DROP FUNCTION IF EXISTS public.support_ticket_assign_log();
DROP FUNCTION IF EXISTS public.support_ticket_assign_guard();
DROP FUNCTION IF EXISTS public.rz_user_can_handle_ticket(uuid, uuid);

DROP TABLE IF EXISTS public.support_ticket_events;

DROP INDEX IF EXISTS public.support_tickets_assignee_idx;
DROP INDEX IF EXISTS public.support_tickets_assigned_by_idx;
DROP INDEX IF EXISTS public.support_ticket_replies_ticket_idx;
DROP INDEX IF EXISTS public.support_tickets_employee_idx;
ALTER TABLE public.support_tickets
  DROP COLUMN IF EXISTS assigned_by,
  DROP COLUMN IF EXISTS assigned_at,
  DROP COLUMN IF EXISTS assignee_user_id;
