-- Rollback de 20261216170000_suporte_email_notificacao_membro.sql.
-- Apaga os emails escolhidos por membro. Os avisos voltam a ir só para os emails do departamento
-- (as funções de envio continuam a funcionar sem esta tabela). Aplicar só com o front-end anterior.

BEGIN;
SET LOCAL lock_timeout = '5s';

DROP FUNCTION IF EXISTS public.support_ticket_member_emails(uuid);
DROP TABLE IF EXISTS public.support_member_emails;

COMMIT;
