import React, { useState } from 'react';
import { MonitorSmartphone, Plus } from 'lucide-react';
import {
  useSupportSystemActions,
  useSupportSystems,
} from '@/modules/support/hooks/useSupportSystems';
import type { SupportTeam } from '../../services/supportSettingsService';
import { SettingsButton, SettingsSwitch } from '../controls';
import { ConfirmDialog, NameDialog } from '../dialogs';
import { ItemMenu } from '../ItemMenu';
import { Empty, LoadError, Row, Section, Skeleton } from '../primitives';

type System = ReturnType<typeof useSupportSystems>['systems'][number];
type OpenDialog = { kind: 'new' } | { kind: 'rename' | 'delete'; system: System } | null;

interface SystemsSectionProps {
  teams: SupportTeam[];
}

/** Sistemas que se podem escolher num pedido (ex.: um programa), por departamento. */
export const SystemsSection: React.FC<SystemsSectionProps> = ({ teams }) => {
  const { systems, isLoading, isError, refetch } = useSupportSystems();
  const actions = useSupportSystemActions();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [isSaving, setIsSaving] = useState(false);
  const run = async (action: () => Promise<unknown>) => {
    setIsSaving(true);
    try {
      if ((await action()) !== false) setDialog(null);
    } finally {
      setIsSaving(false);
    }
  };
  const nextOrder = (teamId: string) =>
    Math.max(0, ...systems.filter(s => s.department_id === teamId).map(s => s.sort_order ?? 0)) + 1;

  return (
    <Section
      title="Sistemas"
      className="mt-12"
      action={
        teams.length > 0 && (
          <SettingsButton icon={Plus} onClick={() => setDialog({ kind: 'new' })}>
            Sistema
          </SettingsButton>
        )
      }
    >
      {isError ? (
        <LoadError what="os sistemas" onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton rows={3} />
      ) : systems.length === 0 ? (
        <Empty>Sem sistemas, os pedidos não perguntam por nenhum.</Empty>
      ) : (
        teams.flatMap(team => {
          const items = systems.filter(s => s.department_id === team.id);
          return items.map((system, index) => (
            <Row
              key={system.id}
              icon={MonitorSmartphone}
              title={system.name}
              detail={team.is_active ? team.name : `${team.name} (desativado)`}
            >
              <ItemMenu
                name={system.name}
                onEdit={() => setDialog({ kind: 'rename', system })}
                onUp={index > 0 ? () => void run(() => actions.move(items, index, -1)) : undefined}
                onDown={
                  index < items.length - 1
                    ? () => void run(() => actions.move(items, index, 1))
                    : undefined
                }
                onDelete={() => setDialog({ kind: 'delete', system })}
              />
              <SettingsSwitch
                checked={system.is_active}
                disabled={isSaving}
                onCheckedChange={() => void run(() => actions.toggle(system))}
                label={`${system.name} disponível nos pedidos novos`}
              />
            </Row>
          ));
        })
      )}
      {dialog?.kind === 'new' && (
        <NameDialog
          title="Novo sistema"
          submitLabel="Criar"
          departments={teams}
          initialDepartmentId={teams[0]?.id}
          isPending={isSaving}
          onClose={() => setDialog(null)}
          onSubmit={(name, teamId) =>
            void run(() => actions.create(name, teamId, nextOrder(teamId)))
          }
        />
      )}
      {dialog?.kind === 'rename' && (
        <NameDialog
          title="Mudar o nome do sistema"
          submitLabel="Guardar"
          initialName={dialog.system.name}
          isPending={isSaving}
          onClose={() => setDialog(null)}
          onSubmit={name => void run(() => actions.rename(dialog.system, name))}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title={`Apagar ${dialog.system.name}?`}
          description="Deixa de aparecer no novo pedido e os tickets que o tinham ficam sem sistema. Para manter esses tickets no filtro, desative-o em vez de o apagar."
          confirmLabel="Apagar"
          isPending={isSaving}
          onClose={() => setDialog(null)}
          onConfirm={() => void run(() => actions.remove(dialog.system))}
        />
      )}
    </Section>
  );
};
