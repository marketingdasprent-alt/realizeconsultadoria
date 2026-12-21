-- Sistemas de suporte: no novo pedido a uma equipa (ex.: Tecnologia da Informação) escolhe-se o
-- sistema do problema (WeGest, UseAuto, Realize…), e quem trata filtra os tickets por sistema.
-- Lista gerida em Configurações → Suporte, como os assuntos.

CREATE TABLE IF NOT EXISTS public.support_systems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  department_id uuid NOT NULL REFERENCES public.support_departments(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- O mesmo nome duas vezes na mesma equipa confundia o filtro.
CREATE UNIQUE INDEX IF NOT EXISTS support_systems_department_name_key
  ON public.support_systems (department_id, lower(btrim(name)));

DROP TRIGGER IF EXISTS update_support_systems_updated_at ON public.support_systems;
CREATE TRIGGER update_support_systems_updated_at
  BEFORE UPDATE ON public.support_systems
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.support_systems ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_systems FROM anon;

-- Os nomes não são sensíveis: quem trata tickets precisa também dos sistemas desativados (tickets antigos).
DROP POLICY IF EXISTS "Sistemas de suporte: ver" ON public.support_systems;
CREATE POLICY "Sistemas de suporte: ver" ON public.support_systems
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Sistemas de suporte: só a equipa da plataforma" ON public.support_systems;
CREATE POLICY "Sistemas de suporte: só a equipa da plataforma" ON public.support_systems
  FOR ALL TO authenticated
  USING (public.rz_is_platform_staff())
  WITH CHECK (public.rz_is_platform_staff());

-- Clientes da Realize Mail também abrem pedidos: veem os sistemas ativos.
GRANT SELECT ON public.support_systems TO mail_client;
DROP POLICY IF EXISTS "Mail: sistemas ativos" ON public.support_systems;
CREATE POLICY "Mail: sistemas ativos" ON public.support_systems
  FOR SELECT TO mail_client USING (is_active = true);

-- O sistema do ticket. Apagar um sistema (ou a sua equipa) deixa os tickets sem sistema, como já
-- acontece com o departamento; para manter a informação desativa-se em vez de apagar.
ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS system_id uuid REFERENCES public.support_systems(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS support_tickets_system_idx
  ON public.support_tickets (system_id) WHERE system_id IS NOT NULL;

-- O sistema tem de ser da equipa do ticket e, num ticket novo, estar ativo (o formulário só mostra
-- esses; isto trava pedidos feitos à mão).
CREATE OR REPLACE FUNCTION public.support_ticket_system_check()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.system_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.support_systems s
    WHERE s.id = NEW.system_id
      AND s.department_id IS NOT DISTINCT FROM NEW.department_id
      AND (s.is_active OR TG_OP = 'UPDATE')
  ) THEN
    -- Ticket passado a outra equipa: o sistema da equipa antiga deixa de fazer sentido.
    IF TG_OP = 'UPDATE' AND NEW.system_id IS NOT DISTINCT FROM OLD.system_id THEN
      NEW.system_id := NULL;
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'O sistema escolhido não está ativo ou não é desta equipa de suporte' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.support_ticket_system_check() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS support_ticket_system_check ON public.support_tickets;
CREATE TRIGGER support_ticket_system_check
  BEFORE INSERT OR UPDATE OF system_id, department_id ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.support_ticket_system_check();

-- Os três sistemas de hoje, na equipa de Tecnologia da Informação (se existir com esse nome).
INSERT INTO public.support_systems (name, department_id, sort_order)
SELECT v.name, d.id, v.sort_order
FROM public.support_departments d
CROSS JOIN (VALUES ('WeGest', 1), ('UseAuto', 2), ('Realize', 3)) AS v(name, sort_order)
WHERE d.name ILIKE 'Tecnologia da Informa%'
ON CONFLICT DO NOTHING;
