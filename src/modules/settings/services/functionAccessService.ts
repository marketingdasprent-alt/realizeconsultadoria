import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import {
  emptyPermissions,
  isOn,
  toPermissionRow,
  type AdminScope,
  type FunctionAccess,
} from '../lib/functionAccess';

// position_permission_group ainda não está nos tipos gerados (docs/permissoes-por-funcao.md).
const untyped = supabase as unknown as SupabaseClient;

interface QueryResult<T> {
  data: T | null;
  error: unknown;
}

const need = <T>(result: QueryResult<T>): T => {
  if (result.error) throw result.error;
  return result.data as T;
};

const check = (result: { error: unknown }) => {
  if (result.error) throw result.error;
};

export interface NamedOption {
  id: string;
  name: string;
}

export interface AccessOptions {
  supportDepartments: NamedOption[];
  companies: (NamedOption & { isActive: boolean })[];
  companyGroups: NamedOption[];
}

export interface LoadedAccess {
  groupId: string;
  access: FunctionAccess;
}

/** Alcance de cada função que dá entrada no admin (só o Super Admin lê esta tabela). */
export interface PositionScope {
  positionId: string;
  scope: AdminScope;
}

export const functionAccessService = {
  /** Fichas que têm esta função como adicional. */
  extraHolders: async (positionId: string): Promise<string[]> =>
    need<{ employee_id: string }[]>(
      await untyped
        .from('employee_extra_positions')
        .select('employee_id')
        .eq('position_id', positionId)
    ).map(row => row.employee_id),

  /** Listas para escolher, iguais para todas as funções. */
  async options(): Promise<AccessOptions> {
    const [departments, companies, groups] = await Promise.all([
      supabase.from('support_departments').select('id, name, is_active').order('sort_order'),
      untyped.from('companies').select('id, name, is_active').order('name'),
      untyped.from('company_groups').select('id, name').order('name'),
    ]);
    return {
      supportDepartments: (need(departments) ?? []).filter(d => d.is_active),
      companies: (
        (need(companies) ?? []) as { id: string; name: string; is_active: boolean }[]
      ).map(c => ({ id: c.id, name: c.name, isActive: c.is_active })),
      companyGroups: (need(groups) ?? []) as NamedOption[],
    };
  },

  async scopes(): Promise<PositionScope[]> {
    const rows = need(
      await untyped
        .from('admin_groups')
        .select('job_position_id, admin_scope')
        .eq('is_active', true)
        .not('job_position_id', 'is', null)
    ) as { job_position_id: string; admin_scope: AdminScope | null }[] | null;
    return (rows ?? []).map(r => ({
      positionId: r.job_position_id,
      scope: r.admin_scope ?? 'company',
    }));
  },

  async load(positionId: string): Promise<LoadedAccess> {
    const groupId = need(
      await untyped.rpc('position_permission_group', { _position_id: positionId })
    ) as string | null;
    if (!groupId) throw new Error('Função sem perfil de acesso.');
    const [profile, permissions, departments, companies, groups] = await Promise.all([
      untyped.from('admin_groups').select('is_active, admin_scope').eq('id', groupId).maybeSingle(),
      supabase.from('admin_group_permissions').select('*').eq('group_id', groupId),
      supabase
        .from('admin_group_support_departments')
        .select('department_id')
        .eq('group_id', groupId),
      untyped.from('admin_group_companies').select('company_id').eq('group_id', groupId),
      untyped.from('admin_group_company_groups').select('company_group_id').eq('group_id', groupId),
    ]);
    const companyIds = ((need(companies) ?? []) as { company_id: string }[]).map(r => r.company_id);
    const companyGroupIds = ((need(groups) ?? []) as { company_group_id: string }[]).map(
      r => r.company_group_id
    );
    const saved = need(profile) as { is_active: boolean; admin_scope: AdminScope | null } | null;
    const list = emptyPermissions();
    for (const row of need(permissions) ?? []) {
      const target = list.find(
        p => p.module_key === row.module_key && p.topic_key === row.topic_key
      );
      if (!target) continue;
      target.can_view = row.can_view;
      target.can_execute = row.can_execute;
      target.scope = (row as { scope?: string }).scope === 'team' ? 'team' : 'all';
    }
    return {
      groupId,
      access: {
        adminEnabled: !!saved?.is_active,
        mode:
          saved?.admin_scope ??
          (companyIds.length + companyGroupIds.length > 0 ? 'custom' : 'company'),
        companyIds,
        companyGroupIds,
        supportDepartmentIds: (need(departments) ?? []).map(d => d.department_id),
        permissions: list,
      },
    };
  },

  async save(groupId: string, access: FunctionAccess): Promise<void> {
    const inGroup = { group_id: groupId };
    check(await supabase.from('admin_group_permissions').delete().eq('group_id', groupId));
    const rows = access.permissions
      .filter(isOn)
      .map(p => toPermissionRow(groupId, p, access.mode === 'team'));
    if (rows.length > 0) check(await supabase.from('admin_group_permissions').insert(rows));

    check(await supabase.from('admin_group_support_departments').delete().eq('group_id', groupId));
    if (access.supportDepartmentIds.length > 0) {
      check(
        await supabase
          .from('admin_group_support_departments')
          .insert(access.supportDepartmentIds.map(id => ({ ...inGroup, department_id: id })))
      );
    }

    // Só com a marca ligada é que quem tem a função entra no admin.
    const flag = need(
      await untyped
        .from('admin_groups')
        .update({ is_active: access.adminEnabled, admin_scope: access.mode })
        .eq('id', groupId)
        .select('id')
    ) as { id: string }[] | null;
    if (!flag?.length) throw new Error('Sem permissão para alterar esta função.');

    check(await untyped.from('admin_group_companies').delete().eq('group_id', groupId));
    check(await untyped.from('admin_group_company_groups').delete().eq('group_id', groupId));
    if (access.mode !== 'custom') return;
    if (access.companyIds.length > 0) {
      check(
        await untyped
          .from('admin_group_companies')
          .insert(access.companyIds.map(id => ({ ...inGroup, company_id: id })))
      );
    }
    if (access.companyGroupIds.length > 0) {
      check(
        await untyped
          .from('admin_group_company_groups')
          .insert(access.companyGroupIds.map(id => ({ ...inGroup, company_group_id: id })))
      );
    }
  },
};
