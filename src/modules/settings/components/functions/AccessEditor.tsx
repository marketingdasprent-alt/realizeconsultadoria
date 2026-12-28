import React, { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { PERMISSIONS_CONFIG } from '@/lib/permissions-config';
import type { AccessOptions, LoadedAccess } from '../../services/functionAccessService';
import { useSaveFunctionAccess } from '../../hooks/useFunctionAccess';
import { errorText } from '../../lib/errors';
import {
  accessKey,
  companiesMissing,
  isOn,
  withMode,
  type FunctionAccess,
} from '../../lib/functionAccess';
import { SettingsSwitch } from '../controls';
import { DepartmentIcon, Row, SaveBar, Section } from '../primitives';
import { ChosenCompanies } from './ChosenCompanies';
import { ModulePermissions } from './ModulePermissions';
import { ScopePicker } from './ScopePicker';

interface AccessEditorProps {
  position: { id: string; name: string };
  loaded: LoadedAccess;
  options: AccessOptions;
  /** Acesso colado de outra função: entra como alteração por guardar. */
  pasted: FunctionAccess | null;
  onDraft: (draft: FunctionAccess, isDirty: boolean) => void;
  onSaved: () => void;
}

/** O que uma função pode ver e fazer. Nada é gravado até carregar em Guardar. */
export const AccessEditor: React.FC<AccessEditorProps> = ({
  position,
  loaded,
  options,
  pasted,
  onDraft,
  onSaved,
}) => {
  const { toast } = useToast();
  const save = useSaveFunctionAccess(position.id);
  const [draft, setDraft] = useState<FunctionAccess>(pasted ?? loaded.access);
  const [baseline, setBaseline] = useState(loaded.access);
  // Dados mais recentes do servidor: entram já se a pessoa ainda não mexeu em nada.
  if (loaded.access !== baseline) {
    if (accessKey(draft) === accessKey(baseline)) setDraft(loaded.access);
    setBaseline(loaded.access);
  }
  const isDirty = accessKey(draft) !== accessKey(loaded.access);

  useEffect(() => onDraft(draft, isDirty), [draft, isDirty, onDraft]);

  const submit = async () => {
    try {
      await save.mutateAsync({ groupId: loaded.groupId, access: draft });
      onSaved();
      const entersAdmin = draft.adminEnabled && draft.permissions.some(isOn);
      toast({
        title: 'Permissões guardadas',
        description: entersAdmin
          ? `Quem tem a função ${position.name} entra na administração com estas permissões.`
          : `A função ${position.name} não dá acesso à administração.`,
      });
    } catch (error: unknown) {
      toast({
        title: 'Não foi possível guardar as permissões',
        description: errorText(error),
        variant: 'destructive',
      });
    }
  };

  const toggleSupport = (id: string, on: boolean) =>
    setDraft({
      ...draft,
      supportDepartmentIds: on
        ? [...draft.supportDepartmentIds, id]
        : draft.supportDepartmentIds.filter(other => other !== id),
    });

  return (
    <>
      <Row
        title="Acesso de administrador"
        className="border-b last:border-b"
        detail={
          draft.adminEnabled
            ? undefined
            : 'Desligado: quem tem esta função só vê os próprios dados.'
        }
      >
        <SettingsSwitch
          label="Acesso de administrador"
          checked={draft.adminEnabled}
          onCheckedChange={adminEnabled => setDraft({ ...draft, adminEnabled })}
        />
      </Row>

      {draft.adminEnabled && (
        <>
          <ScopePicker value={draft.mode} onChange={mode => setDraft(withMode(draft, mode))} />
          {draft.mode === 'custom' && (
            <ChosenCompanies options={options} access={draft} onChange={setDraft} />
          )}
          <Section title="Pode fazer">
            {PERMISSIONS_CONFIG.map(module => (
              <ModulePermissions
                key={module.moduleKey}
                module={module}
                access={draft}
                onChange={setDraft}
              />
            ))}
          </Section>
          {options.supportDepartments.length > 0 && (
            <Section title="Responde a pedidos de suporte de">
              {options.supportDepartments.map(department => (
                <div
                  key={department.id}
                  className="flex min-h-[52px] items-center gap-3 border-b border-rz-line last:border-b-0"
                >
                  <DepartmentIcon name={department.name} />
                  <span className="min-w-0 flex-1">{department.name}</span>
                  <SettingsSwitch
                    label={department.name}
                    checked={draft.supportDepartmentIds.includes(department.id)}
                    onCheckedChange={on => toggleSupport(department.id, on)}
                  />
                </div>
              ))}
            </Section>
          )}
        </>
      )}

      {isDirty && (
        <SaveBar
          isPending={save.isPending}
          blocked={companiesMissing(draft) ? 'Escolha pelo menos uma empresa ou grupo.' : null}
          onCancel={() => setDraft(loaded.access)}
          onSave={() => void submit()}
        />
      )}
    </>
  );
};
