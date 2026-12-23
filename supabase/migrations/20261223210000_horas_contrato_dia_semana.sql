-- Horas do contrato por dia da semana (pedido do Thiago, 23/12): para part-time com dias
-- diferentes (ex.: 4h à segunda, quarta, quinta e sexta e 8h à terça). Sem valor (null), cada dia
-- de trabalho da empresa vale as horas por dia do contrato, como até aqui.
-- Lidas pelo banco de horas (ecrãs) e pelo envio noturno ao PRIMAVERA (rz_contract_minutes).
-- Reversão: DROP FUNCTION public.rz_contract_minutes(date); ALTER TABLE public.employees DROP COLUMN contract_weekday_hours;

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS contract_weekday_hours numeric(4,2)[];

COMMENT ON COLUMN public.employees.contract_weekday_hours IS
  'Horas do contrato de segunda a domingo (7 valores, 0 = folga). Null = contract_daily_hours em cada dia de trabalho da empresa (time_clock_settings.workdays).';

ALTER TABLE public.employees DROP CONSTRAINT IF EXISTS employees_contract_weekday_hours_check;
ALTER TABLE public.employees ADD CONSTRAINT employees_contract_weekday_hours_check CHECK (
  contract_weekday_hours IS NULL
  OR (
    array_length(contract_weekday_hours, 1) = 7
    AND array_ndims(contract_weekday_hours) = 1
    AND 0 <= ALL (contract_weekday_hours)
    AND 12 >= ALL (contract_weekday_hours)
    AND array_position(contract_weekday_hours, NULL) IS NULL
  )
);

-- Minutos previstos pelo contrato de cada colaborador ativo num dia, só pelo dia da semana
-- (sem feriados nem ausências, que o envio já trata). Para o envio noturno ao PRIMAVERA.
CREATE OR REPLACE FUNCTION public.rz_contract_minutes(_day date)
RETURNS TABLE (employee_id uuid, minutes integer)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    e.id,
    CASE
      WHEN e.contract_weekday_hours IS NOT NULL
        THEN round(e.contract_weekday_hours[extract(isodow FROM _day)::int] * 60)::int
      WHEN extract(isodow FROM _day)::smallint = ANY (
        COALESCE((SELECT s.workdays FROM public.time_clock_settings s LIMIT 1), '{1,2,3,4,5}'::smallint[])
      )
        THEN round(COALESCE(e.contract_daily_hours, 8) * 60)::int
      ELSE 0
    END
  FROM public.employees e
  WHERE e.is_active;
$$;

REVOKE ALL ON FUNCTION public.rz_contract_minutes(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rz_contract_minutes(date) TO service_role;
