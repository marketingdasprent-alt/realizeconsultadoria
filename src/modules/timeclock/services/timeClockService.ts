import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { PositionPayload } from '@/lib/geolocation';
import type { TagPayload } from '@/lib/nfc';
import type {
  EntryType,
  PunchMethod,
  TimeClockAttempt,
  TimeClockConfigHistory,
  TimeClockEntryWithRelations,
  TimeClockHistory,
} from '@/lib/timeclock';
import type { EntryKind, WorkdayAction, WorkdayStatus } from '@/lib/workday';

export interface PunchRequest {
  method: PunchMethod;
  /** Iniciar dia / Pausa / Retomar / Terminar dia. */
  action: WorkdayAction;
  tag?: TagPayload;
  /** null sem GPS: o ponto regista-se na mesma e fica a aguardar aprovação. */
  position: PositionPayload | null;
  device_id: string | null;
  /** Observação opcional do colaborador (obrigatória com `at`: é o motivo). */
  note?: string;
  /** Hora de um registo esquecido (ISO), indicada no ✎; fica a aguardar aprovação. */
  at?: string;
}

export interface PunchEntry {
  id: string;
  entry_type: EntryType;
  kind: EntryKind;
  punched_at: string;
  status: string;
  flags: string[];
  distance_m: number | null;
  /** Morada aproximada (OpenStreetMap) quando o registo foi fora dos locais. */
  address: string | null;
  location_name: string | null;
  work_mode: string;
  created_at: string;
}

export interface PunchResponse {
  ok: boolean;
  code: string;
  entry?: PunchEntry | null;
  /** Estado da jornada depois do registo (ou o atual, quando o pedido chegou desatualizado). */
  state?: WorkdayStatus;
  /** Local mais próximo e distância: explicam porque ficou a aguardar aprovação. */
  distance_m?: number | null;
  location_name?: string | null;
}

export interface EntryFilters {
  fromIso: string;
  toIso: string;
  companyId?: string | null;
  employeeId?: string | null;
  status?: string | null;
}

export type TimeClockAttemptWithRelations = TimeClockAttempt & {
  employee?: { name: string; company_id?: string | null } | null;
  location?: { name: string } | null;
};

const ENTRY_SELECT =
  '*, employee:employees(id, name, company_id, is_active), location:time_clock_locations(name)';

export interface CurrentEmployee {
  id: string;
  name: string;
  company_id: string;
  companies: { name: string } | null;
}

export const timeClockService = {
  /**
   * Colaborador associado à sessão atual (null se não houver sessão/colaborador).
   */
  getCurrentEmployee: async (): Promise<{ data: CurrentEmployee | null; error: unknown }> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return { data: null, error: null };
    const { data, error } = await supabase
      .from('employees')
      .select('id, name, company_id, companies(name)')
      .eq('user_id', session.user.id)
      .maybeSingle();
    return { data: (data as CurrentEmployee | null) ?? null, error };
  },

  /**
   * A sessão é administradora da empresa deste colaborador. Usado com a própria ficha: o
   * administrador decide e corrige o próprio ponto; quem só tem a permissão de editar o ponto
   * (chefias) não (a BD confirma em time_clock_admin_review e time_clock_assert_not_self).
   */
  isAdminOfEmployee: async (employeeId: string): Promise<{ data: boolean; error: unknown }> => {
    const { data, error } = await supabase.rpc('rz_admin_of_employee', { p_employee: employeeId });
    return { data: data === true, error };
  },

  /**
   * Regista o ponto do colaborador autenticado (validação feita no servidor).
   */
  punch: async (body: PunchRequest): Promise<{ data: PunchResponse | null; error: unknown }> => {
    const { data, error } = await supabase.functions.invoke<PunchResponse>('clock-punch', { body });
    if (!error) return { data, error: null };
    // Respostas 4xx trazem { ok: false, code } no corpo.
    if (error instanceof FunctionsHttpError) {
      try {
        const payload = (await error.context.json()) as PunchResponse;
        if (payload?.code) return { data: payload, error: null };
      } catch {
        // corpo não é JSON → devolve o erro original
      }
    }
    return { data: null, error };
  },

  /**
   * Registos do colaborador autenticado num intervalo (RLS limita ao próprio).
   */
  /** Corrigir a hora de um registo próprio (últimas 12 h); fica pendente para os RH. */
  correctEntry: async (entryId: string, atIso: string, reason: string) => {
    const { error } = await supabase.rpc('time_clock_correct_entry', {
      _entry_id: entryId,
      _at: atIso,
      _reason: reason,
    });
    return { error };
  },

  getMyEntries: async (employeeId: string, fromIso: string, toIso: string) => {
    const { data, error } = await supabase
      .from('time_clock_entries')
      .select(ENTRY_SELECT)
      .eq('employee_id', employeeId)
      .gte('punched_at', fromIso)
      .lt('punched_at', toIso)
      .order('punched_at', { ascending: false });
    return { data: (data ?? []) as TimeClockEntryWithRelations[], error };
  },

  /**
   * Folha de ponto (admin) filtrada por período, empresa, colaborador e estado.
   */
  getEntries: async ({ fromIso, toIso, companyId, employeeId, status }: EntryFilters) => {
    // A API do Supabase devolve no máximo 1000 linhas por pedido: paginar até ao fim
    // (com 40+ colaboradores um mês tem milhares de picagens).
    const PAGE = 1000;
    const rows: TimeClockEntryWithRelations[] = [];
    for (let from = 0; ; from += PAGE) {
      let query = supabase
        .from('time_clock_entries')
        .select(ENTRY_SELECT)
        .gte('punched_at', fromIso)
        .lt('punched_at', toIso)
        .order('punched_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      if (companyId) query = query.eq('company_id', companyId);
      if (employeeId) query = query.eq('employee_id', employeeId);
      if (status) query = query.eq('status', status);
      const { data, error } = await query;
      if (error) return { data: rows, error };
      rows.push(...((data ?? []) as TimeClockEntryWithRelations[]));
      if (!data || data.length < PAGE) return { data: rows, error: null };
    }
  },

  /**
   * Tentativas rejeitadas (fora do raio, tag inválida, VPN bloqueada, ...).
   */
  getAttempts: async (fromIso: string, toIso: string, companyIds: string[] | null = null) => {
    if (companyIds && companyIds.length === 0) {
      return { data: [] as TimeClockAttemptWithRelations[], error: null };
    }
    // O âmbito entra na consulta (e não depois): o limite de 500 não corta as da escolha.
    const query = supabase
      .from('time_clock_attempts')
      .select(
        companyIds
          ? '*, employee:employees!inner(name, company_id), location:time_clock_locations(name)'
          : '*, employee:employees(name, company_id), location:time_clock_locations(name)'
      )
      .gte('created_at', fromIso)
      .lt('created_at', toIso)
      .order('created_at', { ascending: false })
      .limit(500);
    const { data, error } = await (companyIds
      ? query.in('employee.company_id', companyIds)
      : query);
    return { data: (data ?? []) as unknown as TimeClockAttemptWithRelations[], error };
  },

  /**
   * Histórico de um registo, ou de todos os registos num período. `employeeIds` limita aos
   * colaboradores da escolha do menu Empresa (lista vazia: nada, sem consultar).
   */
  getHistory: async (params: {
    entryId?: string;
    fromIso?: string;
    toIso?: string;
    employeeIds?: string[] | null;
  }) => {
    if (params.employeeIds && params.employeeIds.length === 0) {
      return { data: [] as TimeClockHistory[], error: null };
    }
    let query = supabase
      .from('time_clock_entry_history')
      .select('*')
      .order('changed_at', { ascending: false })
      .limit(500);
    if (params.entryId) query = query.eq('entry_id', params.entryId);
    if (params.fromIso) query = query.gte('changed_at', params.fromIso);
    if (params.toIso) query = query.lt('changed_at', params.toIso);
    if (params.employeeIds) query = query.in('employee_id', params.employeeIds);
    const { data, error } = await query;
    return { data: (data ?? []) as TimeClockHistory[], error };
  },

  /**
   * Cria um registo manual (admin). O motivo fica no histórico.
   */
  createEntry: async (params: {
    employeeId: string;
    entryType: EntryType;
    kind: EntryKind;
    punchedAtIso: string;
    reason: string;
    notes?: string | null;
  }) => {
    const { data, error } = await supabase.rpc('time_clock_admin_create_entry', {
      _employee_id: params.employeeId,
      _entry_type: params.entryType,
      _kind: params.kind,
      _punched_at: params.punchedAtIso,
      _reason: params.reason,
      _notes: params.notes ?? null,
    });
    return { data, error };
  },

  /**
   * Edita hora/tipo de um registo (admin). O motivo fica no histórico.
   */
  updateEntry: async (params: {
    entryId: string;
    entryType: EntryType;
    kind: EntryKind;
    punchedAtIso: string;
    reason: string;
    notes?: string | null;
  }) => {
    const { error } = await supabase.rpc('time_clock_admin_update_entry', {
      _entry_id: params.entryId,
      _entry_type: params.entryType,
      _kind: params.kind,
      _punched_at: params.punchedAtIso,
      _reason: params.reason,
      _notes: params.notes ?? null,
    });
    return { success: !error, error };
  },

  /**
   * Anula ('voided') ou valida/restaura ('valid') um registo (admin).
   */
  setStatus: async (entryId: string, status: 'voided' | 'valid', reason: string) => {
    const { error } = await supabase.rpc('time_clock_admin_set_status', {
      _entry_id: entryId,
      _status: status,
      _reason: reason,
    });
    return { success: !error, error };
  },

  /**
   * Aprova (→ válido) ou rejeita (→ anulado) vários registos pendentes/sinalizados.
   */
  review: async (entryIds: string[], decision: 'approve' | 'reject', reason?: string | null) => {
    const { data, error } = await supabase.rpc('time_clock_admin_review', {
      _entry_ids: entryIds,
      _decision: decision,
      _reason: reason ?? null,
    });
    return { count: (data as number | null) ?? 0, error };
  },

  /**
   * Alterações a locais e tags (raio, IPs, ativar/desativar, novas tags...).
   */
  getConfigHistory: async (fromIso: string) => {
    const { data, error } = await supabase
      .from('time_clock_config_history')
      .select('*')
      .gte('changed_at', fromIso)
      .order('changed_at', { ascending: false })
      .limit(200);
    return { data: (data ?? []) as TimeClockConfigHistory[], error };
  },
};
