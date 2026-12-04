-- Chat: colaboradores de empresas do mesmo grupo de empresas falam entre si.
--
-- Até aqui (20261204100000_chat_super_admin_todas_empresas.sql) só se falava com colegas da
-- própria empresa, e o super admin com toda a gente. Agora também com quem trabalha numa
-- empresa que está num grupo ativo com a minha (company_group_members.status = 'ativo').
--
-- Quem é do grupo mas não da minha empresa aparece no chat com nome, cargo, foto e empresa:
-- sem departamento, contactos nem chefia (esses continuam só para a própria empresa e para o
-- super admin).
--
-- "A minha empresa" é a da ficha de colaborador ativa mais antiga, em todas as funções do chat
-- (chat_is_colleague passa a seguir a mesma regra). Também atualiza chat_start_direct,
-- chat_create_group e chat_add_members (mensagens de erro e empresa da conversa).

-- 1. Empresas do meu grupo (sem a minha) ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_group_company_ids()
RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH me AS (
    SELECT e.company_id FROM employees e
    WHERE e.user_id = auth.uid() AND e.is_active
    ORDER BY e.created_at, e.id LIMIT 1
  )
  SELECT coalesce(array_agg(DISTINCT other.company_id), ARRAY[]::uuid[])
  FROM me
  JOIN company_group_members mine ON mine.company_id = me.company_id AND mine.status = 'ativo'
  JOIN company_group_members other ON other.group_id = mine.group_id AND other.status = 'ativo'
  WHERE other.company_id <> me.company_id;
$$;

-- 2. Pode iniciar conversa com esta pessoa? ------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_can_reach(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.chat_is_colleague(_user_id)
      OR EXISTS (
           SELECT 1 FROM employees e
           WHERE e.user_id = _user_id AND e.is_active
             AND (public.rz_is_super_admin()
                  OR e.company_id = ANY (public.chat_group_company_ids()))
         );
$$;

-- 3. Pessoas do chat -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_contacts()
RETURNS TABLE (
  user_id uuid,
  employee_id uuid,
  name text,
  "position" text,
  department text,
  email text,
  company_id uuid,
  company_name text,
  avatar_path text,
  phone text,
  manager_employee_id uuid
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH me AS (
    SELECT (SELECT e.company_id FROM employees e
            WHERE e.user_id = auth.uid() AND e.is_active
            ORDER BY e.created_at, e.id LIMIT 1) AS company_id,
           public.rz_is_super_admin() AS is_super,
           public.chat_group_company_ids() AS group_companies
  ),
  shared AS (
    SELECT DISTINCT other.user_id
    FROM chat_members mine
    JOIN chat_members other ON other.conversation_id = mine.conversation_id
    WHERE mine.user_id = auth.uid()
  ),
  -- Uma linha por pessoa: a ficha da minha empresa, senão a de uma empresa do grupo, senão a
  -- mais antiga.
  people AS (
    SELECT DISTINCT ON (e.user_id) e.*,
           (me.is_super OR e.company_id = me.company_id) AS visible
    FROM employees e, me
    WHERE e.is_active
      AND e.user_id IS NOT NULL
      AND me.company_id IS NOT NULL
      AND (me.is_super
           OR e.company_id = me.company_id
           OR e.company_id = ANY (me.group_companies)
           OR e.user_id IN (SELECT s.user_id FROM shared s))
    ORDER BY e.user_id,
             (e.company_id = me.company_id) DESC,
             (e.company_id = ANY (me.group_companies)) DESC,
             e.created_at, e.id
  )
  -- Quem não é da minha empresa (e eu não sou super admin) mostra nome, cargo, foto e empresa:
  -- sem departamento, contactos nem chefia.
  SELECT e.user_id, e.id, e.name, e.position,
         CASE WHEN e.visible THEN e.department END,
         CASE WHEN e.visible THEN (SELECT a.username FROM accesses a
          JOIN access_categories ac ON ac.id = a.category_id
          WHERE a.employee_id = e.id AND ac.name = 'Email Pessoal' AND a.username LIKE '%_@_%'
          ORDER BY a.created_at LIMIT 1) END,
         e.company_id, c.name,
         p.avatar_path,
         CASE WHEN e.visible THEN (SELECT ph.phone_number FROM phones ph
          WHERE ph.employee_id = e.id
          ORDER BY ph.created_at LIMIT 1) END,
         CASE WHEN e.visible THEN e.manager_id END
  FROM people e
  JOIN companies c ON c.id = e.company_id
  LEFT JOIN user_profiles p ON p.user_id = e.user_id
  ORDER BY e.name;
$$;

-- 4. Colega da mesma empresa: "a minha empresa" passa a ser sempre a ficha ativa mais antiga
--    (antes era LIMIT 1 sem ordem, e podia não bater com chat_contacts para quem tem várias fichas).
CREATE OR REPLACE FUNCTION public.chat_is_colleague(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM employees e
    WHERE e.user_id = _user_id AND e.is_active
      AND e.company_id = (SELECT me.company_id FROM employees me
                          WHERE me.user_id = auth.uid() AND me.is_active
                          ORDER BY me.created_at, me.id LIMIT 1)
  );
$$;

-- 5. Conversa privada ----------------------------------------------------------------------
/** Abre (ou cria) a conversa privada. Entre empresas diferentes fica na empresa de quem recebe
    (a do meu grupo, se a pessoa tiver ficha em várias). */
CREATE OR REPLACE FUNCTION public.chat_start_direct(_other_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_company uuid;
  v_key text;
  v_conversation uuid;
BEGIN
  SELECT company_id INTO v_company FROM employees WHERE user_id = v_me AND is_active
   ORDER BY created_at, id LIMIT 1;
  IF v_company IS NULL THEN
    RAISE EXCEPTION 'Conta sem colaborador ativo';
  END IF;
  IF _other_user_id IS NULL OR _other_user_id = v_me OR NOT public.chat_can_reach(_other_user_id) THEN
    RAISE EXCEPTION 'Colega inválido';
  END IF;

  IF NOT public.chat_is_colleague(_other_user_id) THEN
    -- A ficha da pessoa numa empresa do meu grupo, senão a mais antiga.
    SELECT company_id INTO v_company FROM employees
     WHERE user_id = _other_user_id AND is_active
     ORDER BY (company_id = ANY (public.chat_group_company_ids())) DESC, created_at, id
     LIMIT 1;
  END IF;

  v_key := least(v_me::text, _other_user_id::text) || ':' || greatest(v_me::text, _other_user_id::text);

  INSERT INTO chat_conversations (company_id, kind, direct_key, created_by)
  VALUES (v_company, 'direct', v_key, v_me)
  ON CONFLICT (direct_key) DO NOTHING;

  SELECT id INTO v_conversation FROM chat_conversations WHERE direct_key = v_key;

  INSERT INTO chat_members (conversation_id, user_id, role)
  VALUES (v_conversation, v_me, 'member'), (v_conversation, _other_user_id, 'member')
  ON CONFLICT DO NOTHING;

  RETURN v_conversation;
END;
$$;

-- 6. Criar grupo ---------------------------------------------------------------------------
/** Cria um grupo (quem cria fica como dono). O super admin pode juntar pessoas de várias empresas. */
CREATE OR REPLACE FUNCTION public.chat_create_group(_title text, _member_ids uuid[])
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_company uuid;
  v_conversation uuid;
  v_member uuid;
BEGIN
  SELECT company_id INTO v_company FROM employees WHERE user_id = v_me AND is_active
   ORDER BY created_at, id LIMIT 1;
  IF v_company IS NULL THEN
    RAISE EXCEPTION 'Conta sem colaborador ativo';
  END IF;
  IF _title IS NULL OR char_length(btrim(_title)) = 0 THEN
    RAISE EXCEPTION 'O grupo precisa de um nome';
  END IF;
  IF coalesce(array_length(_member_ids, 1), 0) = 0 OR array_length(_member_ids, 1) > 200 THEN
    RAISE EXCEPTION 'Escolha entre 1 e 200 colegas';
  END IF;

  INSERT INTO chat_conversations (company_id, kind, title, created_by)
  VALUES (v_company, 'group', btrim(_title), v_me)
  RETURNING id INTO v_conversation;

  INSERT INTO chat_members (conversation_id, user_id, role) VALUES (v_conversation, v_me, 'owner');

  FOREACH v_member IN ARRAY _member_ids LOOP
    IF v_member <> v_me THEN
      IF NOT public.chat_can_reach(v_member) THEN
        RAISE EXCEPTION 'Só pode adicionar colegas da sua empresa ou de empresas do seu grupo';
      END IF;
      INSERT INTO chat_members (conversation_id, user_id) VALUES (v_conversation, v_member)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  RETURN v_conversation;
END;
$$;

-- 7. Adicionar pessoas ao grupo ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_add_members(_conversation_id uuid, _user_ids uuid[])
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_me uuid := auth.uid();
  v_member uuid;
  v_added integer := 0;
  v_names text[] := '{}';
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM chat_conversations c
    JOIN chat_members m ON m.conversation_id = c.id AND m.user_id = v_me
    WHERE c.id = _conversation_id AND c.kind = 'group' AND NOT c.is_default
  ) THEN
    RAISE EXCEPTION 'Só os membros podem adicionar pessoas a este grupo';
  END IF;
  IF coalesce(array_length(_user_ids, 1), 0) = 0 OR array_length(_user_ids, 1) > 200 THEN
    RAISE EXCEPTION 'Escolha entre 1 e 200 colegas';
  END IF;

  FOREACH v_member IN ARRAY _user_ids LOOP
    IF v_member <> v_me THEN
      IF NOT public.chat_can_reach(v_member) THEN
        RAISE EXCEPTION 'Só pode adicionar colegas da sua empresa ou de empresas do seu grupo';
      END IF;
      INSERT INTO chat_members (conversation_id, user_id) VALUES (_conversation_id, v_member)
      ON CONFLICT DO NOTHING;
      IF FOUND THEN
        v_added := v_added + 1;
        v_names := v_names || chat_short_name(v_member);
      END IF;
    END IF;
  END LOOP;

  -- "Ana entrou no grupo" / "Ana e Rui entraram no grupo" / "7 pessoas entraram no grupo"
  IF v_added > 0 THEN
    INSERT INTO chat_messages (conversation_id, sender_id, kind, body)
    VALUES (
      _conversation_id, v_me, 'system',
      CASE
        WHEN v_added = 1 THEN v_names[1] || ' entrou no grupo'
        WHEN v_added <= 4 THEN
          array_to_string(v_names[1:v_added - 1], ', ') || ' e ' || v_names[v_added] || ' entraram no grupo'
        ELSE v_added || ' pessoas entraram no grupo'
      END
    );
  END IF;
  RETURN v_added;
END;
$function$;

REVOKE ALL ON FUNCTION public.chat_group_company_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_group_company_ids() TO authenticated;
