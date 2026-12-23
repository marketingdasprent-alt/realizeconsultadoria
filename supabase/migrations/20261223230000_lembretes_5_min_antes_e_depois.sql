-- Realize 2.0 · Lembretes de ponto 5 minutos antes e 5 minutos depois de cada hora
-- (pedido do Thiago, 23/12/2026: «os lembretes tem que ser 5 min antes e 5 min depois do
-- horario cadastrado em cada perfil» e «os aviso servem para todos»).
--
-- Antes: um aviso só depois da hora mais a tolerância que cada pessoa escolhia, e só para
-- quem tinha guardado o horário no Ponto (13 pessoas).
-- Agora, para todos os colaboradores ativos com acesso ao Realize:
--   * em cada hora do horário (entrada, almoço, regresso e saída) sai um aviso 5 minutos
--     antes e outro 5 minutos depois, se esse registo ainda faltar;
--   * quem não guardou horário usa o horário base da app: seg a sex, 9h-13h e 14h-18h
--     (igual ao DEFAULT_SCHEDULE de src/modules/timeclock/services/scheduleService.ts);
--   * os avisos já não se desligam nem têm tolerância: as colunas reminders e tolerance_min
--     de work_schedules ficam na tabela, sem uso.
-- Continua sem avisos em feriados nacionais e para quem está ausente o dia todo (aprovado).
-- A conta de quem recebe o quê fica em rz_punch_reminders_due(momento), só de leitura e
-- testável para qualquer hora; rz_punch_reminders() (cron de 5 em 5 minutos) envia e regista.
--
-- Reverter:
--   1. Repor rz_punch_reminders() tal como está em 20261016160000_work_schedule_reminders.sql.
--   2. DROP FUNCTION public.rz_punch_reminders_due(timestamptz);
--   3. DELETE FROM public.punch_reminders_sent WHERE slot LIKE '%\_antes';
--      ALTER TABLE public.punch_reminders_sent DROP CONSTRAINT punch_reminders_sent_slot_check,
--        ADD CONSTRAINT punch_reminders_sent_slot_check
--        CHECK (slot IN ('entrada', 'almoco', 'regresso', 'saida'));

-- 1. Avisos «antes» também ficam registados (um por momento do dia) ----------------------
ALTER TABLE public.punch_reminders_sent DROP CONSTRAINT punch_reminders_sent_slot_check,
  ADD CONSTRAINT punch_reminders_sent_slot_check CHECK (slot IN (
    'entrada_antes', 'entrada', 'almoco_antes', 'almoco',
    'regresso_antes', 'regresso', 'saida_antes', 'saida'));

-- 2. Quem deve receber aviso num dado momento (sem enviar nada) -----------------------------
CREATE OR REPLACE FUNCTION public.rz_punch_reminders_due(p_at timestamptz DEFAULT now())
RETURNS TABLE (to_user uuid, on_day date, slot_key text, title text, body text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_local timestamp := p_at AT TIME ZONE 'Europe/Lisbon';
  v_today date := v_local::date;
  v_time time := v_local::time;
  r record;
  v_state text;
  v_paused boolean;
BEGIN
  IF EXISTS (SELECT 1 FROM holidays h WHERE h.date = v_today AND h.is_national) THEN
    RETURN;
  END IF;

  FOR r IN
    SELECT e.id AS employee_id, e.user_id AS uid,
           coalesce(s.days, '{1,2,3,4,5}'::smallint[]) AS days,
           coalesce(s.start_time, time '09:00') AS start_time,
           coalesce(s.end_time, time '18:00') AS end_time,
           CASE WHEN s.user_id IS NULL THEN time '13:00' ELSE s.lunch_start END AS lunch_start,
           CASE WHEN s.user_id IS NULL THEN time '14:00' ELSE s.lunch_end END AS lunch_end
    FROM employees e
    LEFT JOIN work_schedules s ON s.user_id = e.user_id
    WHERE e.is_active AND e.user_id IS NOT NULL
  LOOP
    CONTINUE WHEN NOT (extract(isodow FROM v_today)::smallint = ANY (r.days));

    -- De férias ou ausente hoje (dia completo aprovado): sem lembretes.
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM absences a
      JOIN absence_periods p ON p.absence_id = a.id AND p.status = 'approved'
      WHERE a.employee_id = r.employee_id AND a.status IN ('approved', 'partially_approved')
        AND coalesce(p.period_type, 'full_day') <> 'partial'
        AND p.start_date <= v_today AND p.end_date >= v_today
    );

    -- Estado pelo último registo do dia até este momento: sem registos, a trabalhar, em
    -- pausa ou terminado.
    v_state := NULL;
    SELECT CASE
             WHEN t.entry_type = 'out' AND t.kind = 'work' THEN 'terminado'
             WHEN t.entry_type = 'out' AND t.kind = 'break' THEN 'pausa'
             ELSE 'trabalho'
           END
      INTO v_state
    FROM time_clock_entries t
    WHERE t.employee_id = r.employee_id
      AND (t.punched_at AT TIME ZONE 'Europe/Lisbon')::date = v_today
      AND t.punched_at <= p_at
    ORDER BY t.punched_at DESC
    LIMIT 1;
    v_state := coalesce(v_state, 'nada');
    v_paused := EXISTS (
      SELECT 1 FROM time_clock_entries t
      WHERE t.employee_id = r.employee_id AND t.entry_type = 'out' AND t.kind = 'break'
        AND (t.punched_at AT TIME ZONE 'Europe/Lisbon')::date = v_today
        AND t.punched_at <= p_at
    );

    -- Cada momento tem um aviso de 5 minutos antes (até à hora) e outro de 5 minutos depois
    -- (até 95 minutos depois, para não se perder se o cron atrasar).
    RETURN QUERY
    SELECT r.uid, v_today, w.slot, w.title, w.body
    FROM (VALUES
      ('entrada_antes', r.start_time, -5, 0, v_state = 'nada',
       'Daqui a 5 minutos começa o seu horário',
       format('Não se esqueça de registar a entrada (%s).', to_char(r.start_time, 'HH24:MI'))),
      ('entrada', r.start_time, 5, 95, v_state = 'nada',
       'Já registou a entrada?',
       format('O seu horário começou às %s.', to_char(r.start_time, 'HH24:MI'))),
      ('almoco_antes', r.lunch_start, -5, 0, v_state = 'trabalho' AND NOT v_paused,
       'Daqui a 5 minutos é hora de almoço',
       format('Não se esqueça de registar a pausa (%s).', to_char(r.lunch_start, 'HH24:MI'))),
      ('almoco', r.lunch_start, 5, 95, v_state = 'trabalho' AND NOT v_paused,
       'Hora de almoço',
       format('Ainda não registou a pausa (%s).', to_char(r.lunch_start, 'HH24:MI'))),
      ('regresso_antes', r.lunch_end, -5, 0, v_state = 'pausa',
       'O almoço está a acabar',
       format('Não se esqueça de registar o regresso (%s).', to_char(r.lunch_end, 'HH24:MI'))),
      ('regresso', r.lunch_end, 5, 95, v_state = 'pausa',
       'Regresso do almoço',
       format('Registe o regresso ao trabalho (%s).', to_char(r.lunch_end, 'HH24:MI'))),
      ('saida_antes', r.end_time, -5, 0, v_state IN ('trabalho', 'pausa'),
       'Daqui a 5 minutos acaba o seu dia',
       format('Não se esqueça de registar a saída (%s).', to_char(r.end_time, 'HH24:MI'))),
      ('saida', r.end_time, 5, 95, v_state IN ('trabalho', 'pausa'),
       'Fim do dia',
       format('Ainda está a trabalhar? Registe a saída (%s).', to_char(r.end_time, 'HH24:MI')))
    ) AS w(slot, at, from_min, until_min, missing, title, body)
    WHERE w.at IS NOT NULL
      AND w.missing
      AND v_time >= w.at + make_interval(mins => w.from_min)
      AND v_time < w.at + make_interval(mins => w.until_min)
      AND NOT EXISTS (
        SELECT 1 FROM punch_reminders_sent x
        WHERE x.user_id = r.uid AND x.day = v_today AND x.slot = w.slot);
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.rz_punch_reminders_due(timestamptz) FROM PUBLIC, anon, authenticated;

-- 3. Envio (corre de 5 em 5 minutos, cron rz-punch-reminders) ------------------------------
CREATE OR REPLACE FUNCTION public.rz_punch_reminders()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  d record;
BEGIN
  FOR d IN SELECT * FROM rz_punch_reminders_due(now()) LOOP
    INSERT INTO punch_reminders_sent (user_id, day, slot)
    VALUES (d.to_user, d.on_day, d.slot_key)
    ON CONFLICT DO NOTHING;
    IF FOUND THEN
      PERFORM rz_notify(d.to_user, 'assistant', d.title, d.body, '/colaborador/ponto', NULL);
    END IF;
  END LOOP;

  DELETE FROM punch_reminders_sent WHERE day < (now() AT TIME ZONE 'Europe/Lisbon')::date - 7;
END;
$$;
REVOKE ALL ON FUNCTION public.rz_punch_reminders() FROM PUBLIC, anon, authenticated;
