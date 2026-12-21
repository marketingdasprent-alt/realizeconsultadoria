-- Desfaz 20261221100000_suporte_sistemas.sql (perde o sistema escolhido nos tickets).
DROP TRIGGER IF EXISTS support_ticket_system_check ON public.support_tickets;
DROP FUNCTION IF EXISTS public.support_ticket_system_check();
DROP INDEX IF EXISTS public.support_tickets_system_idx;
ALTER TABLE public.support_tickets DROP COLUMN IF EXISTS system_id;
DROP TABLE IF EXISTS public.support_systems;
