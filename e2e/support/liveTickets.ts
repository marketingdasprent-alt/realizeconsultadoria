// Tempo real simulado: responde ao websocket do Supabase como o servidor e empurra tickets novos,
// respostas e os avisos que os gatilhos da BD criam (user_notifications, kind 'ticket').
import type { Page, WebSocketRoute } from '@playwright/test';
import {
  COMPANY_ID,
  DEPT_RH,
  fulfillJson,
  PEOPLE,
  ticketById,
  userOf,
  type ReplyRow,
  type TicketRow,
  type World,
} from './ticketsWorld';

interface Notice {
  id: string;
  user_id: string;
  kind: 'ticket';
  title: string;
  body: string;
  link: string;
  actor_id: string;
  read_at: string | null;
  created_at: string;
}

interface Binding {
  id: number;
  event: string;
  schema: string;
  table: string;
  filter?: string;
}

interface Frame {
  joinRef: string | null;
  ref: string | null;
  topic: string;
  event: string;
  payload: Record<string, unknown>;
}

const uid = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-${String(900 + n).padStart(12, '0')}`;

/** O cliente fala em lista (vsn 2.0.0) ou em objeto (vsn 1.0.0): responde-se no mesmo formato. */
const parse = (raw: string): { frame: Frame; asList: boolean } => {
  const data = JSON.parse(raw);
  if (Array.isArray(data)) {
    const [joinRef, ref, topic, event, payload] = data;
    return { frame: { joinRef, ref, topic, event, payload }, asList: true };
  }
  const { join_ref: joinRef = null, ref, topic, event, payload } = data;
  return { frame: { joinRef, ref, topic, event, payload }, asList: false };
};

export const startLive = async (page: Page, world: World, notices: Notice[] = []) => {
  const channels = new Map<string, { bindings: Binding[]; send: (f: Frame) => void }>();
  let online = true;
  let socket: WebSocketRoute | null = null;
  let nextId = 1;

  await page.routeWebSocket('**/*.supabase.co/**', ws => {
    // Sem rede: a ligação cai logo e a app volta a tentar.
    if (!online) return void ws.close();
    socket = ws;
    ws.onMessage(raw => {
      if (typeof raw !== 'string') return;
      const { frame, asList } = parse(raw);
      const send = (f: Frame) =>
        ws.send(
          JSON.stringify(
            asList
              ? [f.joinRef, f.ref, f.topic, f.event, f.payload]
              : { ...f, join_ref: f.joinRef, joinRef: undefined }
          )
        );
      const reply = (response: unknown) =>
        send({ ...frame, event: 'phx_reply', payload: { status: 'ok', response } });
      if (frame.event === 'phx_join') {
        const config = frame.payload.config as { postgres_changes?: Omit<Binding, 'id'>[] };
        const bindings = (config?.postgres_changes ?? []).map(b => ({ ...b, id: nextId++ }));
        channels.set(frame.topic, { bindings, send });
        return reply({ postgres_changes: bindings });
      }
      if (frame.event === 'phx_leave') channels.delete(frame.topic);
      reply({});
    });
  });

  await page.route('**/rest/v1/user_notifications**', async route => {
    const params = new URL(route.request().url()).searchParams;
    if (route.request().method() === 'PATCH') {
      const ids = params.get('id') ?? '';
      for (const n of notices) if (ids.includes(n.id)) n.read_at ??= new Date().toISOString();
      return fulfillJson(route, [], 200);
    }
    const onlyUnread = params.get('read_at') === 'is.null';
    return fulfillJson(
      route,
      notices
        .filter(n => !onlyUnread || !n.read_at)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    );
  });

  await page.route('**/rest/v1/rpc/feed_unread_count**', route => fulfillJson(route, 0));

  const emit = (table: string, record: object) => {
    for (const [topic, { bindings, send }] of channels) {
      const ids = bindings
        .filter(b => b.table === table && (b.event === '*' || b.event === 'INSERT'))
        .map(b => b.id);
      if (!ids.length) continue;
      send({
        joinRef: null,
        ref: null,
        topic,
        event: 'postgres_changes',
        payload: {
          ids,
          data: {
            type: 'INSERT',
            schema: 'public',
            table,
            commit_timestamp: new Date().toISOString(),
            columns: [],
            record,
            errors: null,
          },
        },
      });
    }
  };

  /** O aviso que o gatilho da BD cria para quem está com sessão iniciada. */
  const notify = (title: string, subject: string, ticketId: string, actor: string) => {
    const path =
      world.role === 'admin'
        ? '/admin/suporte'
        : world.role === 'team'
          ? '/colaborador/suporte-equipa'
          : '/colaborador/tickets';
    const row: Notice = {
      id: uid('f', notices.length),
      user_id: userOf(world.role).id,
      kind: 'ticket',
      title,
      body: subject,
      link: `${path}?t=${ticketId}`,
      actor_id: actor,
      read_at: null,
      created_at: new Date().toISOString(),
    };
    notices.push(row);
    emit('user_notifications', row);
  };

  return {
    notices,
    /** Quantos canais estão ligados (esperar por eles antes de empurrar). */
    listening: (table: string) =>
      [...channels.values()].some(c => c.bindings.some(b => b.table === table)),
    newTicket: (owner: keyof typeof PEOPLE, subject: string, message: string): string => {
      const now = new Date().toISOString();
      const row: TicketRow = {
        id: uid('b', world.tickets.length),
        subject,
        message,
        priority: 'medium',
        status: 'open',
        department_id: DEPT_RH,
        employee_id: PEOPLE[owner].employeeId,
        company_id: COMPANY_ID,
        created_at: now,
        updated_at: now,
        resolved_at: null,
        admin_notes: null,
        assignee_user_id: null,
        assigned_at: null,
        assigned_by: null,
      };
      world.tickets.push(row);
      emit('support_tickets', row);
      notify('Novo ticket de suporte', subject, row.id, PEOPLE[owner].id);
      return row.id;
    },
    reply: (author: keyof typeof PEOPLE, ticketId: string, message: string) => {
      const role = world.role === 'employee' ? 'admin' : 'employee';
      const row: ReplyRow = {
        id: uid('c', world.replies.length),
        ticket_id: ticketId,
        user_id: PEOPLE[author].id,
        sender_role: role,
        message,
        created_at: new Date().toISOString(),
      };
      world.replies.push(row);
      emit('support_ticket_replies', row);
      notify(
        role === 'admin' ? 'Nova resposta do suporte' : 'Nova resposta num ticket',
        ticketById(world, ticketId).subject,
        ticketId,
        PEOPLE[author].id
      );
    },
    /** Queda da ligação ao vivo: o que chega entretanto não é empurrado. */
    drop: async () => {
      online = false;
      channels.clear();
      await socket?.close();
    },
    restore: () => {
      online = true;
    },
  };
};
