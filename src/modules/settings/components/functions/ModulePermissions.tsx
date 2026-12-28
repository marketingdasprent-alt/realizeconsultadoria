import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  isScopableModule,
  type ModuleTopicsConfig,
  type PermissionScope,
  type TopicConfig,
} from '@/lib/permissions-config';
import {
  isOn,
  moduleScope,
  withModule,
  withModuleScope,
  withPermission,
  type FunctionAccess,
  type TopicPermission,
} from '../../lib/functionAccess';
import { moduleIcon } from '../../lib/icons';
import { SELECT } from '../../lib/styles';
import { cn } from '@/lib/utils';
import { SettingsSwitch } from '../controls';

interface ScopeSelectProps {
  label: string;
  /** null: as funcionalidades do módulo têm alcances diferentes. */
  value: PermissionScope | null;
  onChange: (scope: PermissionScope) => void;
}

const ScopeSelect: React.FC<ScopeSelectProps> = ({ label, value, onChange }) => (
  <select
    aria-label={label}
    value={value ?? ''}
    onChange={event => onChange(event.target.value as PermissionScope)}
    className={cn(SELECT, 'w-auto max-w-44 text-[13px]')}
  >
    {value === null && (
      <option value="" disabled>
        Varia
      </option>
    )}
    <option value="all">Todas as pessoas</option>
    <option value="team">Só a equipa</option>
  </select>
);

interface TopicRowProps {
  topic: TopicConfig;
  permission: TopicPermission;
  showScope: boolean;
  onChange: (change: Partial<TopicPermission>) => void;
}

const TopicRow: React.FC<TopicRowProps> = ({ topic, permission, showScope, onChange }) => {
  const both = topic.hasView && topic.hasExecute;
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-end gap-x-4 gap-y-2 border-b border-rz-line py-2 last:border-b-0">
      <div className="min-w-0 flex-1 basis-48">
        <div>{topic.label}</div>
        <div className="text-[13px] leading-5 text-rz-muted">{topic.description}</div>
      </div>
      {showScope && isOn(permission) && (
        <ScopeSelect
          label={`${topic.label}: sobre quem`}
          value={permission.scope}
          onChange={scope => onChange({ scope })}
        />
      )}
      {topic.hasView && (
        <span className="flex items-center gap-2 text-[13px] text-rz-muted">
          {both && <span aria-hidden>Ver</span>}
          <SettingsSwitch
            label={both ? `Ver: ${topic.label}` : topic.label}
            checked={permission.can_view}
            onCheckedChange={can_view => onChange({ can_view })}
          />
        </span>
      )}
      {topic.hasExecute && (
        <span className="flex items-center gap-2 text-[13px] text-rz-muted">
          {both && <span aria-hidden>Gerir</span>}
          <SettingsSwitch
            label={both ? `Gerir: ${topic.label}` : topic.label}
            checked={permission.can_execute}
            onCheckedChange={can_execute => onChange({ can_execute })}
          />
        </span>
      )}
    </div>
  );
};

interface ModulePermissionsProps {
  module: ModuleTopicsConfig;
  access: FunctionAccess;
  onChange: (access: FunctionAccess) => void;
}

/** Um módulo de «Pode fazer»: a contagem à vista e, ao abrir, um interruptor por funcionalidade. */
export const ModulePermissions: React.FC<ModulePermissionsProps> = ({
  module,
  access,
  onChange,
}) => {
  const Icon = moduleIcon(module.moduleKey);
  const own = access.permissions.filter(p => p.module_key === module.moduleKey);
  const count = own.filter(isOn).length;
  const allOn = module.topics.every(topic => {
    const p = own.find(item => item.topic_key === topic.key);
    return !!p && p.can_view === topic.hasView && p.can_execute === topic.hasExecute;
  });
  const showScope = isScopableModule(module.moduleKey) && access.mode !== 'team';

  return (
    <Collapsible className="border-b border-rz-line last:border-b-0">
      <CollapsibleTrigger className="group flex min-h-12 w-full items-center gap-3 text-left font-medium hover:bg-rz-ink/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rz-primary">
        <Icon className="h-[18px] w-[18px] shrink-0 text-rz-muted" strokeWidth={1.75} aria-hidden />
        <span className="min-w-0 flex-1">{module.moduleLabel}</span>
        <span className="font-normal tabular-nums text-rz-muted">
          {count} de {module.topics.length}
        </span>
        <ChevronRight
          className="mr-1 h-4 w-4 text-rz-muted transition-transform group-data-[state=open]:rotate-90"
          strokeWidth={1.75}
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-3 md:pl-[30px]">
        {module.topics.length > 1 && (
          <div className="flex min-h-11 flex-wrap items-center justify-end gap-4 border-b border-rz-line py-2">
            <span className="flex-1 text-rz-muted">Tudo em {module.moduleLabel}</span>
            {showScope && count > 0 && (
              <ScopeSelect
                label={`${module.moduleLabel}: sobre quem`}
                value={moduleScope(access, module.moduleKey)}
                onChange={scope => onChange(withModuleScope(access, module.moduleKey, scope))}
              />
            )}
            <SettingsSwitch
              label={`Tudo em ${module.moduleLabel}`}
              checked={allOn}
              onCheckedChange={on => onChange(withModule(access, module.moduleKey, on))}
            />
          </div>
        )}
        {module.topics.map(topic => {
          const permission = own.find(p => p.topic_key === topic.key);
          return (
            permission && (
              <TopicRow
                key={topic.key}
                topic={topic}
                permission={permission}
                showScope={showScope}
                onChange={change =>
                  onChange(withPermission(access, module.moduleKey, topic.key, change))
                }
              />
            )
          );
        })}
      </CollapsibleContent>
    </Collapsible>
  );
};
