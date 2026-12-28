import React, { useId, useState } from 'react';
import SupportDepartmentMembers from '@/components/admin/SupportDepartmentMembers';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { sameText } from '@/lib/text';
import { FIELD, SELECT, TEXTAREA } from '../../lib/styles';
import { PRIORITIES, PRIORITY_LABEL } from '../../lib/supportPriority';
import type {
  SubjectInput,
  SupportSubject,
  SupportTeam,
  TeamInput,
} from '../../services/supportSettingsService';
import { Field, FormDialog } from '../dialogs';

interface TeamDialogProps {
  team: SupportTeam | null;
  teams: SupportTeam[];
  isPending: boolean;
  onClose: () => void;
  onSubmit: (input: TeamInput) => void;
}

export const TeamDialog: React.FC<TeamDialogProps> = ({
  team,
  teams,
  isPending,
  onClose,
  onSubmit,
}) => {
  const id = useId();
  const [name, setName] = useState(team?.name ?? '');
  const [description, setDescription] = useState(team?.description ?? '');
  const isTaken = teams.some(other => other.id !== team?.id && sameText(other.name, name));
  return (
    <FormDialog
      title={team ? 'Editar departamento de suporte' : 'Novo departamento de suporte'}
      submitLabel={team ? 'Guardar' : 'Criar'}
      isPending={isPending}
      canSubmit={!!name.trim() && !isTaken}
      onClose={onClose}
      onSubmit={() => onSubmit({ name: name.trim(), description: description.trim() || null })}
    >
      <Field
        label="Nome"
        htmlFor={`${id}-name`}
        hint={isTaken ? 'Já existe um departamento com este nome.' : undefined}
      >
        <input
          id={`${id}-name`}
          className={FIELD}
          value={name}
          maxLength={80}
          onChange={event => setName(event.target.value)}
        />
      </Field>
      <Field label="Descrição (opcional)" htmlFor={`${id}-text`}>
        <textarea
          id={`${id}-text`}
          rows={3}
          className={TEXTAREA}
          value={description}
          onChange={event => setDescription(event.target.value)}
        />
      </Field>
    </FormDialog>
  );
};

interface SubjectDialogProps {
  subject: SupportSubject | null;
  teams: SupportTeam[];
  isPending: boolean;
  onClose: () => void;
  onSubmit: (input: SubjectInput) => void;
}

export const SubjectDialog: React.FC<SubjectDialogProps> = ({
  subject,
  teams,
  isPending,
  onClose,
  onSubmit,
}) => {
  const id = useId();
  const [label, setLabel] = useState(subject?.label ?? '');
  const [teamId, setTeamId] = useState(subject?.department_id ?? '');
  const [priority, setPriority] = useState(subject?.default_priority ?? 'medium');
  return (
    <FormDialog
      title={subject ? 'Editar assunto' : 'Novo assunto'}
      submitLabel={subject ? 'Guardar' : 'Criar'}
      isPending={isPending}
      canSubmit={!!label.trim()}
      onClose={onClose}
      onSubmit={() =>
        onSubmit({
          label: label.trim(),
          department_id: teamId || null,
          default_priority: priority,
        })
      }
    >
      <Field label="Assunto" htmlFor={`${id}-label`}>
        <input
          id={`${id}-label`}
          className={FIELD}
          value={label}
          maxLength={120}
          onChange={event => setLabel(event.target.value)}
        />
      </Field>
      <Field label="Quem recebe" htmlFor={`${id}-team`}>
        <select
          id={`${id}-team`}
          className={SELECT}
          value={teamId}
          onChange={event => setTeamId(event.target.value)}
        >
          <option value="">Sem departamento</option>
          {teams.map(team => (
            <option key={team.id} value={team.id}>
              {team.is_active ? team.name : `${team.name} (desativado)`}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Prioridade ao abrir" htmlFor={`${id}-priority`}>
        <select
          id={`${id}-priority`}
          className={SELECT}
          value={priority}
          onChange={event => setPriority(event.target.value)}
        >
          {PRIORITIES.map(value => (
            <option key={value} value={value}>
              {PRIORITY_LABEL[value][0].toUpperCase() + PRIORITY_LABEL[value].slice(1)}
            </option>
          ))}
        </select>
      </Field>
    </FormDialog>
  );
};

interface MembersDialogProps {
  team: SupportTeam;
  onClose: () => void;
}

export const MembersDialog: React.FC<MembersDialogProps> = ({ team, onClose }) => (
  <Dialog open onOpenChange={isOpen => !isOpen && onClose()}>
    <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Quem responde em {team.name}</DialogTitle>
        <DialogDescription>
          Estas pessoas veem e respondem aos pedidos deste departamento.
        </DialogDescription>
      </DialogHeader>
      <SupportDepartmentMembers departmentId={team.id} departmentName={team.name} />
    </DialogContent>
  </Dialog>
);
