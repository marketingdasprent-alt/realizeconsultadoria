import { useEffect, useState } from 'react';
import { Building2, ChevronDown, ChevronRight, Copy, Loader2, Save, X } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PermissionScopeToggle } from '@/components/admin/PermissionScopeToggle';
import { supabase } from '@/integrations/supabase/client';
import { usePositionAdminSummary, usePositions } from '../../hooks/useCatalog';
import {
  FunctionCompaniesSection,
  type CompanyOption,
  type AdminScope,
  type FunctionCompaniesValue,
} from './FunctionCompaniesSection';
import { useToast } from '@/hooks/use-toast';
import {
  PERMISSIONS_CONFIG,
  isScopableModule,
  type PermissionScope,
} from '@/lib/permissions-config';

interface TopicPermission {
  module_key: string;
  topic_key: string | null;
  can_view: boolean;
  can_execute: boolean;
  scope: PermissionScope;
}

interface SupportDepartment {
  id: string;
  name: string;
}

// position_permission_group ainda não está nos tipos gerados (docs/permissoes-por-funcao.md).
const untyped = supabase as unknown as SupabaseClient;

const emptyPermissions = (): TopicPermission[] =>
  PERMISSIONS_CONFIG.flatMap(module =>
    module.topics.map(topic => ({
      module_key: module.moduleKey,
      topic_key: topic.key,
      can_view: false,
      can_execute: false,
      scope: 'all' as PermissionScope,
    }))
  );

/** Linha a gravar; o alcance só vai quando é "só a equipa" (o padrão da BD é toda a empresa). */
const toPermissionRow = (groupId: string, p: TopicPermission, wholeTeam = false) => ({
  group_id: groupId,
  module_key: p.module_key,
  topic_key: p.topic_key,
  can_view: p.can_view,
  can_edit: p.can_execute,
  can_execute: p.can_execute,
  // «A minha equipa» no alcance do admin: todas as permissões ficam só para a equipa.
  ...(wholeTeam || (p.scope === 'team' && isScopableModule(p.module_key))
    ? { scope: 'team' as const }
    : {}),
});

const errorText = (error: unknown) =>
  (error as { message?: string } | null)?.message || 'Erro inesperado.';

/** Topo de um módulo com alcance: muda o alcance de todas as funcionalidades. */
const ModuleScopeBar = ({
  moduleLabel,
  scope,
  onChange,
}: {
  moduleLabel: string;
  scope: PermissionScope | 'mixed' | null;
  onChange: (scope: PermissionScope) => void;
}) => (
  <div className="flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:pl-12">
    <div>
      <p className="text-sm font-medium">Alcance</p>
      <p className="text-xs text-muted-foreground">
        {scope === null
          ? 'Ative uma funcionalidade para escolher o alcance.'
          : scope === 'mixed'
            ? 'Cada funcionalidade tem o seu alcance. Escolha aqui para mudar todas.'
            : '«Só a minha equipa» limita aos colaboradores abaixo de quem tem esta função, pelo responsável direto da ficha.'}
      </p>
    </div>
    <PermissionScopeToggle
      label={`Alcance de todas as funcionalidades de ${moduleLabel}`}
      value={scope === 'all' || scope === 'team' ? scope : null}
      disabled={scope === null}
      onChange={onChange}
      className="shrink-0 self-start sm:self-auto"
    />
  </div>
);

interface FunctionPermissionsDialogProps {
  /** Função aberta (null = fechado). */
  position: { id: string; name: string } | null;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Permissões de uma função (docs/permissoes-por-funcao.md): quem tem a função na ficha fica
 * administrador com estas permissões. Grava no perfil escondido da função (admin_groups com
 * job_position_id), o mesmo formato dos antigos grupos de acesso.
 */
export const FunctionPermissionsDialog = ({
  position,
  onClose,
  onSaved,
}: FunctionPermissionsDialogProps) => {
  const { toast } = useToast();
  const [groupId, setGroupId] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<TopicPermission[]>(emptyPermissions);
  const [departments, setDepartments] = useState<SupportDepartment[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');
  const [isSaving, setIsSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const positions = usePositions();
  const adminSummary = usePositionAdminSummary();
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [companyGroups, setCompanyGroups] = useState<CompanyOption[]>([]);
  const [adminEnabled, setAdminEnabled] = useState(false);
  const [companyScope, setCompanyScope] = useState<FunctionCompaniesValue>({
    mode: 'company',
    companyIds: new Set(),
    companyGroupIds: new Set(),
  });
  // «A minha equipa»: tudo fica só para a equipa; os seletores por funcionalidade não contam.
  const teamMode = adminEnabled && companyScope.mode === 'team';
  const companiesMissing =
    companyScope.mode === 'custom' &&
    companyScope.companyIds.size + companyScope.companyGroupIds.size === 0;

  useEffect(() => {
    if (!position) return;
    let cancelled = false;
    setState('loading');
    (async () => {
      try {
        const group = await untyped.rpc('position_permission_group', {
          _position_id: position.id,
        });
        if (group.error || !group.data) throw group.error ?? new Error('Sem perfil.');
        const id = group.data as string;
        const [perms, depts, groupDepts, comps, cgroups, chosenComps, chosenGroups] =
          await Promise.all([
            supabase.from('admin_group_permissions').select('*').eq('group_id', id),
            supabase
              .from('support_departments')
              .select('id, name, is_active')
              .order('sort_order', { ascending: true }),
            supabase
              .from('admin_group_support_departments')
              .select('department_id')
              .eq('group_id', id),
            untyped.from('companies').select('id, name, is_active').order('name'),
            untyped.from('company_groups').select('id, name').order('name'),
            untyped.from('admin_group_companies').select('company_id').eq('group_id', id),
            untyped
              .from('admin_group_company_groups')
              .select('company_group_id')
              .eq('group_id', id),
          ]);
        for (const res of [perms, depts, groupDepts, comps, cgroups, chosenComps, chosenGroups]) {
          if (res.error) throw res.error;
        }
        if (cancelled) return;
        const companyIds = new Set(
          ((chosenComps.data ?? []) as { company_id: string }[]).map(r => r.company_id)
        );
        const companyGroupIds = new Set(
          ((chosenGroups.data ?? []) as { company_group_id: string }[]).map(r => r.company_group_id)
        );
        setCompanies(
          ((comps.data ?? []) as { id: string; name: string; is_active: boolean }[]).filter(
            c => c.is_active || companyIds.has(c.id)
          )
        );
        setCompanyGroups((cgroups.data ?? []) as CompanyOption[]);
        const profile = await supabase.from('admin_groups').select('*').eq('id', id).maybeSingle();
        if (profile.error) throw profile.error;
        if (cancelled) return;
        setAdminEnabled(!!profile.data?.is_active);
        const savedScope = (profile.data as { admin_scope?: AdminScope } | null)?.admin_scope;
        setCompanyScope({
          mode: savedScope ?? (companyIds.size + companyGroupIds.size > 0 ? 'custom' : 'company'),
          companyIds,
          companyGroupIds,
        });

        const initial = emptyPermissions();
        const withPerms = new Set<string>();
        for (const row of perms.data ?? []) {
          const target = initial.find(
            p => p.module_key === row.module_key && p.topic_key === row.topic_key
          );
          if (!target) continue;
          target.can_view = row.can_view;
          target.can_execute = row.can_execute;
          target.scope = (row as { scope?: string }).scope === 'team' ? 'team' : 'all';
          if (row.can_view || row.can_execute) withPerms.add(row.module_key);
        }
        setGroupId(id);
        setPermissions(initial);
        setExpanded(withPerms);
        setDepartments((depts.data ?? []).filter(d => d.is_active));
        setSelectedDepartments(new Set((groupDepts.data ?? []).map(d => d.department_id)));
        setState('ready');
      } catch {
        if (!cancelled) setState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [position, attempt]);

  // «Copiar de outra função»: preenche a janela com o perfil da outra função (sem gravar).
  const [copying, setCopying] = useState(false);
  const copyFrom = async (source: { id: string; name: string }) => {
    setCopying(true);
    try {
      const found = await untyped
        .from('admin_groups')
        .select('*')
        .eq('job_position_id', source.id)
        .maybeSingle();
      if (found.error) throw found.error;
      const profile = found.data as {
        id: string;
        is_active: boolean;
        admin_scope?: AdminScope;
      } | null;
      if (!profile) {
        toast({
          title: `A função ${source.name} ainda não tem permissões`,
          description: 'Não há nada para copiar.',
        });
        return;
      }
      const [perms, groupDepts, chosenComps, chosenGroups] = await Promise.all([
        supabase.from('admin_group_permissions').select('*').eq('group_id', profile.id),
        supabase
          .from('admin_group_support_departments')
          .select('department_id')
          .eq('group_id', profile.id),
        untyped.from('admin_group_companies').select('company_id').eq('group_id', profile.id),
        untyped
          .from('admin_group_company_groups')
          .select('company_group_id')
          .eq('group_id', profile.id),
      ]);
      for (const res of [perms, groupDepts, chosenComps, chosenGroups]) {
        if (res.error) throw res.error;
      }
      const copied = emptyPermissions();
      const withPerms = new Set<string>();
      for (const row of perms.data ?? []) {
        const target = copied.find(
          p => p.module_key === row.module_key && p.topic_key === row.topic_key
        );
        if (!target) continue;
        target.can_view = row.can_view;
        target.can_execute = row.can_execute;
        target.scope = (row as { scope?: string }).scope === 'team' ? 'team' : 'all';
        if (row.can_view || row.can_execute) withPerms.add(row.module_key);
      }
      const companyIds = new Set(
        ((chosenComps.data ?? []) as { company_id: string }[]).map(r => r.company_id)
      );
      const companyGroupIds = new Set(
        ((chosenGroups.data ?? []) as { company_group_id: string }[]).map(r => r.company_group_id)
      );
      setPermissions(copied);
      setExpanded(withPerms);
      setSelectedDepartments(new Set((groupDepts.data ?? []).map(d => d.department_id)));
      setAdminEnabled(!!profile.is_active);
      setCompanyScope({
        mode:
          profile.admin_scope ??
          (companyIds.size + companyGroupIds.size > 0 ? 'custom' : 'company'),
        companyIds,
        companyGroupIds,
      });
      toast({
        title: `Permissões de ${source.name} copiadas`,
        description: 'Reveja e carregue em Guardar para as gravar nesta função.',
      });
    } catch (error: unknown) {
      toast({
        title: 'Não foi possível copiar as permissões',
        description: errorText(error),
        variant: 'destructive',
      });
    } finally {
      setCopying(false);
    }
  };
  const copySources = positions.items.filter(
    p =>
      p.id !== position?.id &&
      ((adminSummary.data?.get(p.id)?.permissionCount ?? 0) > 0 ||
        !!adminSummary.data?.get(p.id)?.adminEnabled)
  );

  const setPermission = (
    moduleKey: string,
    topicKey: string,
    field: 'can_view' | 'can_execute',
    value: boolean
  ) =>
    setPermissions(prev =>
      prev.map(p =>
        p.module_key === moduleKey && p.topic_key === topicKey ? { ...p, [field]: value } : p
      )
    );

  const setScope = (moduleKey: string, topicKey: string | null, scope: PermissionScope) =>
    setPermissions(prev =>
      prev.map(p =>
        p.module_key === moduleKey && (topicKey === null || p.topic_key === topicKey)
          ? { ...p, scope }
          : p
      )
    );

  const moduleScope = (moduleKey: string): PermissionScope | 'mixed' | null => {
    const active = permissions.filter(
      p => p.module_key === moduleKey && (p.can_view || p.can_execute)
    );
    if (active.length === 0) return null;
    return active.every(p => p.scope === active[0].scope) ? active[0].scope : 'mixed';
  };

  const toggleAll = (moduleKey: string, field: 'can_view' | 'can_execute', value: boolean) =>
    setPermissions(prev =>
      prev.map(p => {
        if (p.module_key !== moduleKey) return p;
        const topic = PERMISSIONS_CONFIG.find(m => m.moduleKey === moduleKey)?.topics.find(
          t => t.key === p.topic_key
        );
        if (!topic) return p;
        if (field === 'can_view' && !topic.hasView) return p;
        if (field === 'can_execute' && !topic.hasExecute) return p;
        return { ...p, [field]: value };
      })
    );

  const moduleState = (
    moduleKey: string,
    field: 'can_view' | 'can_execute'
  ): boolean | 'indeterminate' => {
    const config = PERMISSIONS_CONFIG.find(m => m.moduleKey === moduleKey);
    const topics = config?.topics.filter(t => (field === 'can_view' ? t.hasView : t.hasExecute));
    if (!topics?.length) return false;
    const checked = permissions.filter(
      p => p.module_key === moduleKey && p[field] && topics.some(topic => topic.key === p.topic_key)
    ).length;
    if (checked === 0) return false;
    return checked === topics.length ? true : 'indeterminate';
  };

  const toggleExpanded = (moduleKey: string) =>
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(moduleKey)) next.delete(moduleKey);
      else next.add(moduleKey);
      return next;
    });

  const save = async () => {
    if (!groupId || companiesMissing) return;
    setIsSaving(true);
    try {
      const del = await supabase.from('admin_group_permissions').delete().eq('group_id', groupId);
      if (del.error) throw del.error;
      const rows = permissions
        .filter(p => p.can_view || p.can_execute)
        .map(p => toPermissionRow(groupId, p, companyScope.mode === 'team'));
      if (rows.length > 0) {
        const ins = await supabase.from('admin_group_permissions').insert(rows);
        if (ins.error) throw ins.error;
      }
      const delDepts = await supabase
        .from('admin_group_support_departments')
        .delete()
        .eq('group_id', groupId);
      if (delDepts.error) throw delDepts.error;
      if (selectedDepartments.size > 0) {
        const insDepts = await supabase.from('admin_group_support_departments').insert(
          [...selectedDepartments].map(departmentId => ({
            group_id: groupId,
            department_id: departmentId,
          }))
        );
        if (insDepts.error) throw insDepts.error;
      }
      // Função de administrador: só com a marca ligada é que quem tem a função entra no admin.
      const flag = await supabase
        .from('admin_groups')
        .update({ is_active: adminEnabled, admin_scope: companyScope.mode } as never)
        .eq('id', groupId)
        .select('id');
      if (flag.error) throw flag.error;
      if (!flag.data?.length) throw new Error('Sem permissão para alterar esta função.');
      // Empresas da função: sem escolha = só a empresa da ficha (nenhuma linha).
      const delComps = await untyped.from('admin_group_companies').delete().eq('group_id', groupId);
      if (delComps.error) throw delComps.error;
      const delGroups = await untyped
        .from('admin_group_company_groups')
        .delete()
        .eq('group_id', groupId);
      if (delGroups.error) throw delGroups.error;
      if (companyScope.mode === 'custom' && companyScope.companyIds.size > 0) {
        const ins = await untyped.from('admin_group_companies').insert(
          [...companyScope.companyIds].map(companyId => ({
            group_id: groupId,
            company_id: companyId,
          }))
        );
        if (ins.error) throw ins.error;
      }
      if (companyScope.mode === 'custom' && companyScope.companyGroupIds.size > 0) {
        const ins = await untyped.from('admin_group_company_groups').insert(
          [...companyScope.companyGroupIds].map(companyGroupId => ({
            group_id: groupId,
            company_group_id: companyGroupId,
          }))
        );
        if (ins.error) throw ins.error;
      }
      toast({
        title: 'Permissões guardadas',
        description:
          adminEnabled && rows.length > 0
            ? `Quem tem a função ${position?.name} entra no admin com estas permissões.`
            : `A função ${position?.name} não dá acesso ao admin.`,
      });
      onSaved();
      onClose();
    } catch (error: unknown) {
      toast({
        title: 'Não foi possível guardar as permissões',
        description: errorText(error),
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const activeCount = permissions.filter(p => p.can_view || p.can_execute).length;

  return (
    <Dialog open={!!position} onOpenChange={open => !open && !isSaving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Permissões: {position?.name}</DialogTitle>
          <DialogDescription>
            Quem tem esta função na ficha entra no admin com estas permissões. Sem nenhuma
            permissão, a função não dá acesso ao admin.
          </DialogDescription>
        </DialogHeader>

        {state === 'loading' ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : state === 'error' ? (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700">
            <span className="flex-1">Não foi possível carregar as permissões desta função.</span>
            <button
              type="button"
              onClick={() => setAttempt(n => n + 1)}
              className="font-semibold underline"
            >
              Tentar outra vez
            </button>
          </div>
        ) : (
          <div className="space-y-6 py-2">
            {copySources.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Copy className="h-4 w-4 text-muted-foreground" aria-hidden />
                <Select
                  value=""
                  onValueChange={id => {
                    const source = copySources.find(p => p.id === id);
                    if (source) void copyFrom(source);
                  }}
                  disabled={copying || isSaving}
                >
                  <SelectTrigger
                    aria-label="Copiar permissões de outra função"
                    className="h-9 w-auto min-w-[240px] rounded-full text-[13px]"
                  >
                    <SelectValue
                      placeholder={copying ? 'A copiar…' : 'Copiar permissões de outra função…'}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {copySources.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-start gap-3 rounded-lg border p-4">
              <div className="min-w-0 flex-1">
                <Label htmlFor="function-admin-enabled" className="text-base font-medium">
                  Permissão de admin
                </Label>
                <p className="text-sm text-muted-foreground">
                  {adminEnabled
                    ? 'Quem tem esta função entra no admin com as permissões abaixo.'
                    : 'Desligada: ninguém entra no admin por esta função, mesmo com as permissões abaixo marcadas.'}
                </p>
              </div>
              <Switch
                id="function-admin-enabled"
                checked={adminEnabled}
                onCheckedChange={setAdminEnabled}
              />
            </div>

            {adminEnabled && (
              <FunctionCompaniesSection
                companies={companies}
                companyGroups={companyGroups}
                value={companyScope}
                onChange={next => {
                  // «Tudo»: todos os módulos e funcionalidades marcados (ver e executar).
                  // Sair de «A minha equipa»: as permissões voltam a valer para todo o alcance.
                  if (companyScope.mode === 'team' && next.mode !== 'team') {
                    setPermissions(prev => prev.map(p => ({ ...p, scope: 'all' })));
                  }
                  if (next.mode === 'all' && companyScope.mode !== 'all') {
                    setPermissions(prev =>
                      prev.map(p => {
                        const topic = PERMISSIONS_CONFIG.find(
                          m => m.moduleKey === p.module_key
                        )?.topics.find(t => t.key === p.topic_key);
                        return {
                          ...p,
                          can_view: !!topic?.hasView,
                          can_execute: !!topic?.hasExecute,
                          scope: 'all',
                        };
                      })
                    );
                  }
                  setCompanyScope(next);
                }}
              />
            )}

            {adminEnabled && companyScope.mode === 'all' && (
              <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                Com «Tudo», quem tem esta função vê todas as empresas e todos os módulos ficam
                marcados abaixo. Não fica Super Admin: não gere acessos, empresas, funções nem
                permissões; isso continua só na lista de Acessos.
              </p>
            )}

            <div>
              <Label className="text-base font-medium">Módulos e funcionalidades</Label>
              <p className="mb-4 text-sm text-muted-foreground">
                {activeCount > 0
                  ? `${activeCount} ${activeCount === 1 ? 'funcionalidade ativa' : 'funcionalidades ativas'}.`
                  : 'Nenhuma permissão: esta função não dá acesso ao admin.'}
              </p>
              <div className="divide-y rounded-lg border">
                {PERMISSIONS_CONFIG.map(module => {
                  const isOpen = expanded.has(module.moduleKey);
                  const view = moduleState(module.moduleKey, 'can_view');
                  const execute = moduleState(module.moduleKey, 'can_execute');
                  const hasView = module.topics.some(t => t.hasView);
                  const hasExecute = module.topics.some(t => t.hasExecute);
                  return (
                    <Collapsible
                      key={module.moduleKey}
                      open={isOpen}
                      onOpenChange={() => toggleExpanded(module.moduleKey)}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-muted/50">
                        <CollapsibleTrigger asChild>
                          <button
                            type="button"
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <span className="font-medium">{module.moduleLabel}</span>
                            <Badge variant="outline" className="text-xs">
                              {module.topics.length} funcionalidades
                            </Badge>
                          </button>
                        </CollapsibleTrigger>
                        <div className="flex items-center gap-6">
                          {hasView && (
                            <label className="flex items-center gap-2 text-sm text-muted-foreground">
                              Ver
                              <Checkbox
                                aria-label={`Ver tudo em ${module.moduleLabel}`}
                                checked={view === 'indeterminate' ? 'indeterminate' : view}
                                onCheckedChange={checked =>
                                  toggleAll(module.moduleKey, 'can_view', checked === true)
                                }
                              />
                            </label>
                          )}
                          {hasExecute && (
                            <label className="flex items-center gap-2 text-sm text-muted-foreground">
                              Executar
                              <Checkbox
                                aria-label={`Executar tudo em ${module.moduleLabel}`}
                                checked={execute === 'indeterminate' ? 'indeterminate' : execute}
                                onCheckedChange={checked =>
                                  toggleAll(module.moduleKey, 'can_execute', checked === true)
                                }
                              />
                            </label>
                          )}
                        </div>
                      </div>
                      <CollapsibleContent>
                        <div className="border-t bg-muted/30">
                          {isScopableModule(module.moduleKey) && !teamMode && (
                            <ModuleScopeBar
                              moduleLabel={module.moduleLabel}
                              scope={moduleScope(module.moduleKey)}
                              onChange={scope => setScope(module.moduleKey, null, scope)}
                            />
                          )}
                          <Table>
                            <TableHeader>
                              <TableRow className="hover:bg-transparent">
                                <TableHead className="pl-12">Funcionalidade</TableHead>
                                <TableHead className="w-24 text-center">Ver</TableHead>
                                <TableHead className="w-24 text-center">Executar</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {module.topics.map(topic => {
                                const perm = permissions.find(
                                  p =>
                                    p.module_key === module.moduleKey && p.topic_key === topic.key
                                );
                                return (
                                  <TableRow key={topic.key} className="hover:bg-muted/50">
                                    <TableCell className="pl-12">
                                      <span className="font-medium">{topic.label}</span>
                                      <p className="text-xs text-muted-foreground">
                                        {topic.description}
                                      </p>
                                      {isScopableModule(module.moduleKey) &&
                                        !teamMode &&
                                        perm &&
                                        (perm.can_view || perm.can_execute) && (
                                          <PermissionScopeToggle
                                            label={`Alcance de ${topic.label}`}
                                            value={perm.scope}
                                            onChange={scope =>
                                              setScope(module.moduleKey, topic.key, scope)
                                            }
                                            className="mt-2"
                                          />
                                        )}
                                    </TableCell>
                                    <TableCell className="text-center">
                                      {topic.hasView ? (
                                        <Checkbox
                                          aria-label={`Ver: ${topic.label}`}
                                          checked={perm?.can_view || false}
                                          onCheckedChange={checked =>
                                            setPermission(
                                              module.moduleKey,
                                              topic.key,
                                              'can_view',
                                              checked === true
                                            )
                                          }
                                        />
                                      ) : (
                                        <span className="text-muted-foreground">—</span>
                                      )}
                                    </TableCell>
                                    <TableCell className="text-center">
                                      {topic.hasExecute ? (
                                        <Checkbox
                                          aria-label={`Executar: ${topic.label}`}
                                          checked={perm?.can_execute || false}
                                          onCheckedChange={checked =>
                                            setPermission(
                                              module.moduleKey,
                                              topic.key,
                                              'can_execute',
                                              checked === true
                                            )
                                          }
                                        />
                                      ) : (
                                        <span className="text-muted-foreground">—</span>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  );
                })}
              </div>
            </div>

            {departments.length > 0 && (
              <div>
                <Label className="flex items-center gap-2 text-base font-medium">
                  <Building2 className="h-4 w-4" />
                  Departamentos de suporte
                </Label>
                <p className="mb-4 text-sm text-muted-foreground">
                  Tickets de suporte que quem tem esta função pode ver e gerir.
                </p>
                <div className="space-y-3 rounded-lg border p-4">
                  {departments.map(dept => (
                    <div key={dept.id} className="flex items-center gap-3">
                      <Checkbox
                        id={`fn-dept-${dept.id}`}
                        checked={selectedDepartments.has(dept.id)}
                        onCheckedChange={checked =>
                          setSelectedDepartments(prev => {
                            const next = new Set(prev);
                            if (checked === true) next.add(dept.id);
                            else next.delete(dept.id);
                            return next;
                          })
                        }
                      />
                      <Label htmlFor={`fn-dept-${dept.id}`} className="cursor-pointer font-normal">
                        {dept.name}
                      </Label>
                    </div>
                  ))}
                  {selectedDepartments.size === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Nenhum departamento: não vê tickets de suporte com departamento atribuído.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t pt-4">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            <X className="mr-2 h-4 w-4" />
            Cancelar
          </Button>
          <Button
            variant="gold"
            onClick={() => void save()}
            disabled={isSaving || state !== 'ready' || companiesMissing}
          >
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            {isSaving ? 'A guardar…' : 'Guardar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
