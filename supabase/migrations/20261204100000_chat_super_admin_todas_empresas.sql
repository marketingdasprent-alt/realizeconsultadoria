-- Chat: o super admin fala com colaboradores de todas as empresas.
--
-- Antes, o chat só via a empresa da ficha de quem está ligado (chat_directory e
-- chat_is_colleague), mesmo para o super admin. Agora:
--   1. chat_contacts(): lista de pessoas do chat. Colegas da minha empresa; para o super admin,
--      os colaboradores ativos de todas as empresas; e, para toda a gente, quem já está numa
--      conversa comigo (para ver o nome de quem escreve num grupo/conversa entre empresas).
--   2. chat_can_reach(): colega da minha empresa, ou qualquer colaborador ativo se eu for super admin.
--      Usada ao abrir conversas, criar grupos e adicionar pessoas.
--   3. Conversa privada entre empresas diferentes fica na empresa de quem a recebe.
--
-- chat_directory() e chat_is_colleague() ficam iguais: são usadas pelo organograma, tarefas,
-- feed e reconhecimentos, que continuam a ser só da própria empresa.

-- 1. Pode iniciar conversa com esta pessoa? ------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_can_reach(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.chat_is_colleague(_user_id)
      OR (public.rz_is_super_admin() AND EXISTS (
            SELECT 1 FROM employees e WHERE e.user_id = _user_id AND e.is_active
          ));
$$;

-- 2. Pessoas do chat -----------------------------------------------------------------------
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
           public.rz_is_super_admin() AS is_super
  ),
  shared AS (
    SELECT DISTINCT other.user_id
    FROM chat_members mine
    JOIN chat_members other ON other.conversation_id = mine.conversation_id
    WHERE mine.user_id = auth.uid()
  ),
  -- Uma linha por pessoa: quem tem ficha em várias empresas aparece com a da minha empresa,
  -- senão com a mais antiga.
  people AS (
    SELECT DISTINCT ON (e.user_id) e.*,
           (me.is_super OR e.company_id = me.company_id) AS visible
    FROM employees e, me
    WHERE e.is_active
      AND e.user_id IS NOT NULL
      AND me.company_id IS NOT NULL
      AND (me.is_super
           OR e.company_id = me.company_id
           OR e.user_id IN (SELECT s.user_id FROM shared s))
    ORDER BY e.user_id, (e.company_id = me.company_id) DESC, e.created_at, e.id
  )
  -- Quem só aparece por partilhar uma conversa comigo (outra empresa, e eu não sou super admin)
  -- mostra nome, cargo e foto: sem departamento, contactos nem chefia.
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

-- 3. Conversa privada ----------------------------------------------------------------------
/** Abre (ou cria) a conversa privada. Entre empresas diferentes fica na empresa de quem recebe. */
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
    SELECT company_id INTO v_company FROM employees
     WHERE user_id = _other_user_id AND is_active
     ORDER BY created_at, id LIMIT 1;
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

-- 4. Criar grupo ---------------------------------------------------------------------------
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
        RAISE EXCEPTION 'Só pode adicionar colegas da sua empresa (ou, sendo super admin, de qualquer empresa)';
      END IF;
      INSERT INTO chat_members (conversation_id, user_id) VALUES (v_conversation, v_member)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  RETURN v_conversation;
END;
$$;

-- 5. Adicionar pessoas ao grupo ------------------------------------------------------------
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
        RAISE EXCEPTION 'Só pode adicionar colegas da sua empresa (ou, sendo super admin, de qualquer empresa)';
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

-- Índices para a lista de pessoas do super admin (todas as empresas: email e telefone por pessoa).
CREATE INDEX IF NOT EXISTS employees_user_id_idx ON public.employees (user_id);
CREATE INDEX IF NOT EXISTS accesses_employee_id_idx ON public.accesses (employee_id);
CREATE INDEX IF NOT EXISTS phones_employee_id_idx ON public.phones (employee_id);

REVOKE ALL ON FUNCTION public.chat_can_reach(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.chat_contacts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_can_reach(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.chat_contacts() TO authenticated;
