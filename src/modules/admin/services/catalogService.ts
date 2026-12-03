import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

/** Listas geridas no admin: departamentos e funções (cargos) das fichas dos colaboradores. */
export type CatalogKind = 'departments' | 'job_positions';

export interface CatalogItem {
  id: string;
  name: string;
}

/** Coluna da ficha do colaborador que guarda o nome escolhido. */
const EMPLOYEE_COLUMN: Record<CatalogKind, 'department' | 'position'> = {
  departments: 'department',
  job_positions: 'position',
};

const friendly = (error: { code?: string; message: string }) =>
  error.code === '23505' ? new Error('Já existe um item com esse nome.') : new Error(error.message);

export const catalogService = {
  /** Itens da lista, por ordem alfabética. */
  list: async (kind: CatalogKind): Promise<{ data: CatalogItem[]; error: unknown }> => {
    const { data, error } = await supabase.from(kind).select('id, name');
    const items = (data ?? []).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    return { data: items, error };
  },

  /** Quantos colaboradores (ativos ou não) têm cada nome na ficha. */
  usage: async (kind: CatalogKind): Promise<{ data: Map<string, number>; error: unknown }> => {
    const column = EMPLOYEE_COLUMN[kind];
    const { data, error } = await supabase.from('employees').select(column).not(column, 'is', null);
    const counts = new Map<string, number>();
    for (const row of (data ?? []) as Record<string, string | null>[]) {
      const name = row[column];
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return { data: counts, error };
  },

  create: async (kind: CatalogKind, name: string) => {
    const { data, error } = await supabase
      .from(kind)
      .insert({ name: name.trim() })
      .select('id, name')
      .single();
    return { data: data as CatalogItem | null, error: error ? friendly(error) : null };
  },

  /** Muda o nome (as fichas com o nome antigo mudam também, na base de dados). */
  rename: async (kind: CatalogKind, id: string, name: string) => {
    const { error } = await supabase.from(kind).update({ name: name.trim() }).eq('id', id);
    return { error: error ? friendly(error) : null };
  },

  /** Tira da lista (as fichas guardam o nome que tinham até alguém escolher outro). */
  remove: async (kind: CatalogKind, id: string) => {
    const { error } = await supabase.from(kind).delete().eq('id', id);
    if (!error) return { error: null };
    // Departamento com funções (job_positions.department_id ON DELETE RESTRICT).
    return {
      error:
        error.code === '23503' && kind === 'departments'
          ? new Error('Este departamento ainda tem funções. Mova-as ou apague-as primeiro.')
          : new Error(error.message),
    };
  },
};

/** Função com o departamento a que pertence (null = ainda por arrumar). */
export interface PositionItem extends CatalogItem {
  departmentId: string | null;
}

// job_positions.department_id ainda não está nos tipos gerados (docs/departamentos-funcoes.md).
const untyped = supabase as unknown as SupabaseClient;

/** Funções dentro dos departamentos (docs/departamentos-funcoes.md). */
export const positionService = {
  list: async (): Promise<{ data: PositionItem[]; error: unknown }> => {
    const { data, error } = await untyped.from('job_positions').select('id, name, department_id');
    const items = ((data ?? []) as { id: string; name: string; department_id: string | null }[])
      .map(row => ({ id: row.id, name: row.name, departmentId: row.department_id }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    return { data: items, error };
  },

  create: async (name: string, departmentId: string) => {
    const { data, error } = await untyped
      .from('job_positions')
      .insert({ name: name.trim(), department_id: departmentId })
      .select('id, name, department_id')
      .single();
    const row = data as { id: string; name: string; department_id: string | null } | null;
    return {
      data: row ? { id: row.id, name: row.name, departmentId: row.department_id } : null,
      error: error ? friendly(error) : null,
    };
  },

  /** Passa a função para outro departamento (as fichas não mudam: guardam o nome). */
  move: async (id: string, departmentId: string) => {
    const { error } = await untyped
      .from('job_positions')
      .update({ department_id: departmentId })
      .eq('id', id);
    return { error: error ? friendly(error) : null };
  },
};

/** Por função: quantas permissões tem e quantas pessoas ficam admin por ela. */
export interface PositionAdminSummary {
  groupId: string;
  /** Marca «Função de administrador» (o perfil da função está ativo). */
  adminEnabled: boolean;
  permissionCount: number;
  memberCount: number;
}

export const positionAdminService = {
  summary: async (): Promise<{ data: Map<string, PositionAdminSummary>; error: unknown }> => {
    const { data, error } = await untyped.rpc('position_admin_summary');
    const map = new Map<string, PositionAdminSummary>();
    for (const row of (data ?? []) as {
      position_id: string;
      group_id: string;
      is_active?: boolean;
      admin_enabled?: boolean;
      permission_count: number;
      member_count: number;
    }[]) {
      map.set(row.position_id, {
        groupId: row.group_id,
        adminEnabled: Boolean(row.admin_enabled ?? row.is_active),
        permissionCount: Number(row.permission_count) || 0,
        memberCount: Number(row.member_count) || 0,
      });
    }
    return { data: map, error };
  },
};
