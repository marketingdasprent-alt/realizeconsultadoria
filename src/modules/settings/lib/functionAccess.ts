import {
  PERMISSIONS_CONFIG,
  isScopableModule,
  type PermissionScope,
} from '@/lib/permissions-config';
import { onSessionReset } from '@/lib/session-memory';

/** Alcance da permissão de admin (docs/funcao-empresas-e-equipa.md, secção 3). */
export type AdminScope = 'team' | 'company' | 'group' | 'custom' | 'all';

export interface TopicPermission {
  module_key: string;
  topic_key: string | null;
  can_view: boolean;
  can_execute: boolean;
  scope: PermissionScope;
}

/** Tudo o que se edita no acesso de uma função. */
export interface FunctionAccess {
  adminEnabled: boolean;
  mode: AdminScope;
  companyIds: string[];
  companyGroupIds: string[];
  supportDepartmentIds: string[];
  permissions: TopicPermission[];
}

export type PermissionField = 'can_view' | 'can_execute';

export const SCOPE_TEXT: Record<AdminScope, { label: string; hint: string }> = {
  team: {
    label: 'A minha equipa',
    hint: 'Só os colaboradores abaixo da pessoa, pelo responsável direto da ficha.',
  },
  company: { label: 'A empresa toda', hint: 'Todos os dados da empresa da ficha de cada pessoa.' },
  group: {
    label: 'O grupo todo',
    hint: 'Todas as empresas do grupo a que pertence a empresa da ficha.',
  },
  custom: { label: 'Empresas escolhidas', hint: 'Só as empresas e os grupos que escolher abaixo.' },
  all: {
    label: 'Tudo',
    hint: 'Todas as empresas, nos módulos ligados abaixo. Não torna a pessoa Super Admin: não gere acessos, empresas, funções nem permissões.',
  },
};

const topicOf = (permission: TopicPermission) =>
  PERMISSIONS_CONFIG.find(m => m.moduleKey === permission.module_key)?.topics.find(
    t => t.key === permission.topic_key
  );

export const isOn = (permission: TopicPermission) => permission.can_view || permission.can_execute;

export const emptyPermissions = (): TopicPermission[] =>
  PERMISSIONS_CONFIG.flatMap(module =>
    module.topics.map(topic => ({
      module_key: module.moduleKey,
      topic_key: topic.key,
      can_view: false,
      can_execute: false,
      scope: 'all' as PermissionScope,
    }))
  );

/**
 * Linha a gravar, sempre com o alcance: numa gravação de várias linhas, a que não o leva ficava a
 * null (a base recusa). Com «A minha equipa», todas as permissões ficam só para a equipa.
 */
export const toPermissionRow = (groupId: string, p: TopicPermission, wholeTeam: boolean) => ({
  group_id: groupId,
  module_key: p.module_key,
  topic_key: p.topic_key,
  can_view: p.can_view,
  can_edit: p.can_execute,
  can_execute: p.can_execute,
  scope:
    wholeTeam || (p.scope === 'team' && isScopableModule(p.module_key))
      ? ('team' as const)
      : ('all' as const),
});

/** Falta escolher empresas (o alcance «Empresas escolhidas» não pode ficar vazio). */
export const companiesMissing = (access: FunctionAccess) =>
  access.adminEnabled &&
  access.mode === 'custom' &&
  access.companyIds.length + access.companyGroupIds.length === 0;

/**
 * Mudar o alcance. Entrar em «Tudo» liga todas as permissões; sair de «A minha equipa» devolve
 * cada permissão ao alcance inteiro.
 */
export const withMode = (access: FunctionAccess, mode: AdminScope): FunctionAccess => {
  if (mode === access.mode) return access;
  let permissions = access.permissions;
  if (access.mode === 'team') permissions = permissions.map(p => ({ ...p, scope: 'all' }));
  if (mode === 'all') {
    permissions = permissions.map(p => {
      const topic = topicOf(p);
      return {
        ...p,
        can_view: !!topic?.hasView,
        can_execute: !!topic?.hasExecute,
        scope: 'all',
      };
    });
  }
  return { ...access, mode, permissions };
};

export const withPermission = (
  access: FunctionAccess,
  moduleKey: string,
  topicKey: string,
  change: Partial<Pick<TopicPermission, 'can_view' | 'can_execute' | 'scope'>>
): FunctionAccess => ({
  ...access,
  permissions: access.permissions.map(p =>
    p.module_key === moduleKey && p.topic_key === topicKey ? { ...p, ...change } : p
  ),
});

/** Ligar ou desligar um módulo inteiro (só o que cada funcionalidade tem). */
export const withModule = (
  access: FunctionAccess,
  moduleKey: string,
  on: boolean
): FunctionAccess => ({
  ...access,
  permissions: access.permissions.map(p => {
    if (p.module_key !== moduleKey) return p;
    const topic = topicOf(p);
    return { ...p, can_view: on && !!topic?.hasView, can_execute: on && !!topic?.hasExecute };
  }),
});

export const withModuleScope = (
  access: FunctionAccess,
  moduleKey: string,
  scope: PermissionScope
): FunctionAccess => ({
  ...access,
  permissions: access.permissions.map(p => (p.module_key === moduleKey ? { ...p, scope } : p)),
});

/** Alcance comum às funcionalidades ligadas do módulo; null se não há nenhuma ou se diferem. */
export const moduleScope = (access: FunctionAccess, moduleKey: string): PermissionScope | null => {
  const active = access.permissions.filter(p => p.module_key === moduleKey && isOn(p));
  if (active.length === 0) return null;
  return active.every(p => p.scope === active[0].scope) ? active[0].scope : null;
};

/**
 * O que ficaria gravado, numa forma estável, para saber se há alterações por guardar. O que não
 * chega à base (alcance de permissões desligadas, empresas fora de «Empresas escolhidas») não conta.
 */
export const accessKey = (access: FunctionAccess) => {
  const custom = access.mode === 'custom';
  return JSON.stringify([
    access.adminEnabled,
    access.mode,
    custom ? [...access.companyIds].sort() : [],
    custom ? [...access.companyGroupIds].sort() : [],
    [...access.supportDepartmentIds].sort(),
    access.permissions.filter(isOn).map(p => toPermissionRow('', p, access.mode === 'team')),
  ]);
};

export interface AccessClipboard extends FunctionAccess {
  sourceId: string;
  sourceName: string;
}

const CLIPBOARD_KEY = 'rz.function-access-clipboard';

// A cópia não passa para a conta seguinte no mesmo separador.
onSessionReset(() => {
  try {
    sessionStorage.removeItem(CLIPBOARD_KEY);
  } catch {
    // Sem armazenamento não há cópia para limpar.
  }
});

export const readClipboard = (): AccessClipboard | null => {
  try {
    const raw = sessionStorage.getItem(CLIPBOARD_KEY);
    return raw ? (JSON.parse(raw) as AccessClipboard) : null;
  } catch {
    return null;
  }
};

export const writeClipboard = (data: AccessClipboard) => {
  try {
    sessionStorage.setItem(CLIPBOARD_KEY, JSON.stringify(data));
  } catch {
    // Sem armazenamento (modo privado): a cópia fica só enquanto a página estiver aberta.
  }
};
