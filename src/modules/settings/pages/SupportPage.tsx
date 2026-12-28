import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { SettingsButton } from '../components/controls';
import { ConfirmDialog } from '../components/dialogs';
import { Empty, LoadError, Section, SettingsPage, Skeleton } from '../components/primitives';
import { SubjectRows } from '../components/support/SubjectRows';
import { MembersDialog, SubjectDialog, TeamDialog } from '../components/support/SupportDialogs';
import { SystemsSection } from '../components/support/SystemsSection';
import { TeamStrip } from '../components/support/TeamStrip';
import { useSupportSettings } from '../hooks/useSupportSettings';
import type { SupportSubject, SupportTeam } from '../services/supportSettingsService';

type OpenDialog =
  | { kind: 'team'; team: SupportTeam | null }
  | { kind: 'members' | 'delete-team'; team: SupportTeam }
  | { kind: 'subject'; subject: SupportSubject | null }
  | { kind: 'delete-subject'; subject: SupportSubject }
  | null;

/** Definições → Suporte: quem responde e para onde vai cada assunto. */
const SupportPage: React.FC = () => {
  const { role } = useAuth();
  const { isSuperAdmin } = useAdminPermissions();
  const support = useSupportSettings();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);
  const closeIf = async (saved: Promise<boolean>) => {
    if (await saved) close();
  };

  if (support.isLoading || support.isError) {
    return (
      <SettingsPage title="Suporte">
        {support.isError ? (
          <LoadError what="o suporte" onRetry={() => void support.refetch()} />
        ) : (
          <Skeleton rows={8} />
        )}
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title="Suporte">
      <Section
        title="Quem responde"
        action={
          <SettingsButton icon={Plus} onClick={() => setDialog({ kind: 'team', team: null })}>
            Departamento
          </SettingsButton>
        }
      >
        {support.teams.length === 0 ? (
          <Empty>Ainda não há departamentos de suporte.</Empty>
        ) : (
          <TeamStrip
            teams={support.teams}
            canManageMembers={role === 'admin' || isSuperAdmin}
            isSaving={support.isSaving}
            onPeople={team => setDialog({ kind: 'members', team })}
            onEdit={team => setDialog({ kind: 'team', team })}
            onToggle={team => void support.toggleTeam(team)}
            onMove={(index, direction) => void support.moveTeam(index, direction)}
            onDelete={team => setDialog({ kind: 'delete-team', team })}
          />
        )}
      </Section>

      <Section
        title="Para onde vai cada assunto"
        className="mt-12"
        action={
          <SettingsButton icon={Plus} onClick={() => setDialog({ kind: 'subject', subject: null })}>
            Assunto
          </SettingsButton>
        }
      >
        {support.subjects.length === 0 ? (
          <Empty>Ainda não há assuntos.</Empty>
        ) : (
          <SubjectRows
            teams={support.teams}
            subjects={support.subjects}
            isSaving={support.isSaving}
            onEdit={subject => setDialog({ kind: 'subject', subject })}
            onToggle={subject => void support.toggleSubject(subject)}
            onMove={(items, index, direction) => void support.moveSubject(items, index, direction)}
            onDelete={subject => setDialog({ kind: 'delete-subject', subject })}
          />
        )}
      </Section>

      <SystemsSection teams={support.teams} />

      {dialog?.kind === 'members' && <MembersDialog team={dialog.team} onClose={close} />}
      {dialog?.kind === 'team' && (
        <TeamDialog
          team={dialog.team}
          teams={support.teams}
          isPending={support.isSaving}
          onClose={close}
          onSubmit={input => void closeIf(support.saveTeam(dialog.team?.id ?? null, input))}
        />
      )}
      {dialog?.kind === 'subject' && (
        <SubjectDialog
          subject={dialog.subject}
          teams={support.teams}
          isPending={support.isSaving}
          onClose={close}
          onSubmit={input => void closeIf(support.saveSubject(dialog.subject?.id ?? null, input))}
        />
      )}
      {dialog?.kind === 'delete-team' && (
        <ConfirmDialog
          title={`Apagar ${dialog.team.name}?`}
          description="Não se pode desfazer. Para deixar de receber pedidos novos sem perder nada, desligue-o em vez de o apagar."
          confirmLabel="Apagar"
          isPending={support.isSaving}
          onClose={close}
          onConfirm={() => void closeIf(support.deleteTeam(dialog.team.id))}
        />
      )}
      {dialog?.kind === 'delete-subject' && (
        <ConfirmDialog
          title={`Apagar ${dialog.subject.label}?`}
          description="Deixa de aparecer nos pedidos novos. Não se pode desfazer."
          confirmLabel="Apagar"
          isPending={support.isSaving}
          onClose={close}
          onConfirm={() => void closeIf(support.deleteSubject(dialog.subject.id))}
        />
      )}
    </SettingsPage>
  );
};

export default SupportPage;
