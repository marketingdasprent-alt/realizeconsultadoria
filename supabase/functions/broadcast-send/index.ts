// Pessoas → Comunicados: envia um comunicado por email (Brevo, de marketing@dasprent.pt) aos
// colaboradores escolhidos e, se pedido, publica-o na app (notifications → Feed → Comunicados,
// com notificação no telemóvel pelo trigger rz_push_on_notice).
//
// POST {
//   subject, message (texto), senderName,
//   employeeIds: string[],                 // quem foi escolhido (a função relê da BD)
//   audience: { mode: 'all'|'company'|'department'|'people', companyIds: string[], label },
//   publishInApp: boolean,
//   attachments: { name, path, type, size }[],   // bucket marketing-emails
//   test?: boolean                         // só para o próprio admin, sem histórico nem app
// } → { ok, sent, failed: string[], requested, notices }
//
// POST { action: 'remind', noticeIds: string[], employeeIds: string[] } → volta a mandar a
// notificação do comunicado a quem ainda não confirmou (só as pessoas indicadas) → { ok, sent }
//
// Âmbito por empresa: só se envia a colaboradores (e se publica em empresas) que o chamador
// administra; senão 403 e nada é enviado nem gravado. O aviso para todos (company_id nulo) e os
// avisos globais só para super admin.
//
// Só administradores com o módulo Comunicados (marketing → email, executar) ou super admins.

import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { authenticatedCaller, denyUnlessScope, type AdminCaller } from '../_shared/admin-caller.ts';
import { broadcastScope, remindScope, type ScopeNeeds } from '../_shared/company-access.ts';
import { broadcastEmailHtml, cleanSignatureHtml } from '../_shared/broadcast-email.ts';

const SENDER_EMAIL = 'marketing@dasprent.pt';
const BATCH_SIZE = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

/** Tipos de imagem que também aparecem no cartão do comunicado no Feed. */
const NOTICE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

interface Attachment {
  name: string;
  path: string;
  type: string;
  size: number;
}

interface BroadcastRequest {
  action?: string;
  noticeIds?: string[];
  subject?: string;
  message?: string;
  senderName?: string;
  signatureId?: string | null;
  employeeIds?: string[];
  audience?: { mode?: string; companyIds?: string[]; label?: string };
  publishInApp?: boolean;
  /** false: só na app (sem email). */
  sendEmail?: boolean;
  attachments?: Attachment[];
  test?: boolean;
}

/** Resposta de recusa no formato desta função, ou null se o âmbito é todo do chamador. */
const denyScope = async (caller: AdminCaller, scope: ScopeNeeds) => {
  const denied = await denyUnlessScope(caller, corsHeaders, scope);
  if (!denied) return null;
  const detail = (await denied.json().catch(() => null)) as { error?: string } | null;
  return json({ ok: false, error: detail?.error ?? 'Sem permissão.' }, denied.status);
};

/** Lembrar quem falta: a notificação outra vez, só para essas pessoas (push-send). */
const remind = async (db: SupabaseClient, caller: AdminCaller, body: BroadcastRequest) => {
  const token = Deno.env.get('MAIL_SYSTEM_TOKEN');
  const noticeIds = [...new Set(body.noticeIds ?? [])].slice(0, 500);
  const employeeIds = [...new Set(body.employeeIds ?? [])].slice(0, 2000);
  if (!token || !noticeIds.length || !employeeIds.length) {
    return json({ ok: false, error: 'Nada para lembrar.' }, 400);
  }
  // Âmbito: as empresas das pessoas e dos avisos têm de ser administradas por quem chama
  const { data: scopePeople, error: scopePeopleError } = await db
    .from('employees')
    .select('user_id, company_id, is_active')
    .in('id', employeeIds);
  const { data: notices, error: noticesError } = await db
    .from('notifications')
    .select('id, company_id, employee_id')
    .in('id', noticeIds);
  if (scopePeopleError || noticesError) {
    return json({ ok: false, error: 'Não foi possível verificar o âmbito.' }, 500);
  }
  const noticeEmployeeIds = (notices ?? []).flatMap(n =>
    n.company_id || !n.employee_id ? [] : [n.employee_id as string]
  );
  const { data: noticePeople } = noticeEmployeeIds.length
    ? await db.from('employees').select('id, company_id').in('id', noticeEmployeeIds)
    : { data: [] as { id: string; company_id: string | null }[] };
  const outside = await denyScope(
    caller,
    remindScope({
      peopleCompanyIds: (scopePeople ?? []).map(p => p.company_id as string | null),
      notices: (notices ?? []) as { company_id: string | null; employee_id: string | null }[],
      requestedNotices: noticeIds.length,
      companyOfEmployee: new Map((noticePeople ?? []).map(p => [p.id, p.company_id])),
    })
  );
  if (outside) return outside;

  const people = (scopePeople ?? []).filter(p => p.is_active && p.user_id);
  const userIds = people.map(person => person.user_id as string);
  let sent = 0;
  for (const noticeId of noticeIds) {
    const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/push-send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-system-token': token },
      body: JSON.stringify({ notice_id: noticeId, user_ids: userIds }),
    });
    const result = (await res.json().catch(() => null)) as { sent?: number } | null;
    sent += result?.sent ?? 0;
  }
  return json({ ok: true, sent, people: userIds.length });
};

const handle = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const caller = await authenticatedCaller(req, corsHeaders);
  if (caller instanceof Response) return caller;

  const db = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    }
  );
  const { data: allowed } = await db.rpc('has_module_permission', {
    _user_id: caller.userId,
    _module_key: 'marketing',
    _permission: 'execute',
    _topic_key: 'email',
  });
  if (!allowed) return json({ ok: false, error: 'Sem permissão para enviar comunicados.' }, 403);

  const brevoKey = Deno.env.get('BREVO_API_KEY');
  if (!brevoKey) return json({ ok: false, error: 'Configuração de email em falta.' }, 500);

  const body = (await req.json().catch(() => null)) as BroadcastRequest | null;
  if (body?.action === 'remind') return remind(db, caller, body);
  const subject = body?.subject?.trim().slice(0, 200) ?? '';
  const message = body?.message?.trim().slice(0, 20000) ?? '';
  const senderName = body?.senderName?.trim().slice(0, 120) ?? '';
  if (!subject || !message || !senderName) {
    return json({ ok: false, error: 'Falta o assunto, a mensagem ou quem assina.' }, 400);
  }
  const ids = [...new Set((body?.employeeIds ?? []).filter(id => typeof id === 'string'))];
  const test = body?.test === true;

  // Quem recebe: relido da BD (ativos), sem endereços repetidos.
  const { data: people, error: peopleError } = test
    ? { data: [], error: null }
    : await db
        .from('employees')
        .select('id, email, company_id')
        .in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
        .eq('is_active', true);
  if (peopleError) return json({ ok: false, error: 'Não foi possível ler os colaboradores.' }, 500);
  // Âmbito: nenhuma pessoa nem empresa fora das que o chamador administra (antes de enviar nada)
  const outside = await denyScope(
    caller,
    broadcastScope({
      test,
      publishInApp: body?.publishInApp === true,
      audienceMode: body?.audience?.mode,
      audienceCompanyIds: body?.audience?.companyIds ?? [],
      peopleCompanyIds: (people ?? []).map(person => person.company_id as string | null),
    })
  );
  if (outside) return outside;
  // Só na app: ninguém recebe email (o teste continua a ir por email a quem o pede).
  const appOnly = !test && body?.sendEmail === false;
  if (appOnly && !body?.publishInApp) {
    return json({ ok: false, error: 'Escolha enviar por email, na app ou os dois.' }, 400);
  }
  const emails = test
    ? [caller.email ?? ''].filter(email => EMAIL.test(email))
    : appOnly
      ? []
      : [
          ...new Set(
            (people ?? [])
              .map(person => (person.email ?? '').trim().toLowerCase())
              .filter(email => EMAIL.test(email))
          ),
        ];
  if (!emails.length && !(body?.publishInApp && (people ?? []).length)) {
    return json(
      { ok: false, error: test ? 'A sua conta não tem email.' : 'Ninguém para enviar.' },
      400
    );
  }

  // Anexos: ligações assinadas (1 h) que o Brevo vai buscar.
  const attachments: { url: string; name: string }[] = [];
  for (const file of body?.attachments ?? []) {
    const { data: signed } = await db.storage
      .from('marketing-emails')
      .createSignedUrl(file.path, 3600);
    if (signed?.signedUrl) attachments.push({ url: signed.signedUrl, name: file.name });
  }

  // Assinatura de email de quem envia (só as próprias; o HTML é limpo antes de entrar).
  let signatureHtml: string | null = null;
  if (typeof body?.signatureId === 'string') {
    // As da própria conta e as da conta ligada (admin ↔ colaborador).
    const { data: linked } = await db
      .from('employees')
      .select('user_id, admin_user_id')
      .or(`admin_user_id.eq.${caller.userId},user_id.eq.${caller.userId}`);
    const owners = [
      caller.userId,
      ...(linked ?? []).flatMap(row => [row.user_id, row.admin_user_id]),
    ].filter((id): id is string => !!id);
    const { data: signature } = await db
      .from('mail_signatures')
      .select('html')
      .eq('id', body.signatureId)
      .in('user_id', owners)
      .maybeSingle();
    signatureHtml = signature?.html ? cleanSignatureHtml(signature.html) : null;
  }

  const html = broadcastEmailHtml({ subject, message, senderName, signatureHtml });
  const failed: string[] = [];
  let sent = 0;
  for (let i = 0; i < emails.length; i += BATCH_SIZE) {
    const batch = emails.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(email =>
        fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            sender: { name: senderName, email: SENDER_EMAIL },
            to: [{ email }],
            subject: test ? `[Teste] ${subject}` : subject,
            htmlContent: html,
            ...(attachments.length ? { attachment: attachments } : {}),
          }),
        })
      )
    );
    results.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value.ok) sent += 1;
      else failed.push(batch[index]);
    });
  }
  if (test) return json({ ok: sent > 0, sent, failed, requested: emails.length, notices: 0 });

  // Na app: um aviso para todos, um por empresa ou um por pessoa.
  let notices = 0;
  if (body?.publishInApp && (people ?? []).length) {
    const mode = body.audience?.mode;
    // Imagens anexadas (até 10): copiadas para notice-images e mostradas no cartão do Feed. Só
    // as que este admin carregou (o caminho começa pela conta dele).
    const images: string[] = [];
    const batch = crypto.randomUUID();
    for (const file of (body.attachments ?? [])
      .filter(f => NOTICE_IMAGE_TYPES.has(f.type) && f.path?.startsWith(`${caller.userId}/`))
      .slice(0, 10)) {
      const { data: blob, error: downloadError } = await db.storage
        .from('marketing-emails')
        .download(file.path);
      if (downloadError || !blob) continue;
      const ext = file.path.split('.').pop() || 'png';
      const target = `${batch}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await db.storage
        .from('notice-images')
        .upload(target, blob, { contentType: file.type, upsert: false });
      if (uploadError) console.error('[broadcast-send] imagem', uploadError.message);
      else images.push(target);
    }
    const base = {
      title: subject,
      message,
      created_by: caller.userId,
      is_active: true,
      // Quem enviou (aparece no Feed em vez de "Comunicado dos RH")
      sender_name: senderName || null,
      images: images.length ? images : null,
    };
    type NoticeRow = typeof base & { company_id: string | null; employee_id: string | null };
    const rows: NoticeRow[] =
      mode === 'all'
        ? [{ ...base, company_id: null, employee_id: null }]
        : mode === 'company'
          ? [...new Set(body.audience?.companyIds ?? [])].map(companyId => ({
              ...base,
              company_id: companyId,
              employee_id: null,
            }))
          : (people ?? []).map(person => ({ ...base, company_id: null, employee_id: person.id }));
    const { error: noticeError, count } = await db
      .from('notifications')
      .insert(rows, { count: 'exact' });
    if (noticeError) console.error('[broadcast-send] app', noticeError.message);
    else notices = count ?? rows.length;
  }

  const { error: historyError } = await db.from('marketing_emails').insert({
    subject,
    message,
    sender: senderName,
    cc_emails: null,
    recipients_count: sent,
    requested_count: emails.length,
    failed_emails: failed,
    audience_label: body?.audience?.label?.slice(0, 200) ?? null,
    published_in_app: notices > 0,
    attachments_metadata: body?.attachments?.length ? body.attachments : null,
    created_by: caller.userId,
  });
  if (historyError) console.error('[broadcast-send] histórico', historyError.message);

  return json({ ok: sent > 0 || notices > 0, sent, failed, requested: emails.length, notices });
};

serve(async (req: Request) => {
  try {
    return await handle(req);
  } catch (error) {
    // Qualquer exceção (rede, RPC): 500 geral, com CORS e sem detalhe interno
    console.error('[broadcast-send]', error instanceof Error ? error.name : 'erro');
    return json({ ok: false, error: 'Erro interno.' }, 500);
  }
});
