import React, { useId, useState } from 'react';
import { sameText } from '@/lib/text';
import type { SettingsPerson } from '../../hooks/usePeople';
import { SELECT } from '../../lib/styles';
import { Field, FormDialog } from '../dialogs';

interface AssignDialogProps {
  department: { id: string; name: string };
  people: SettingsPerson[];
  positions: { id: string; name: string }[];
  isAdminPosition: (id: string) => boolean;
  /** Falso enquanto não se sabe que funções dão acesso de administrador. */
  isAdminKnown: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (person: SettingsPerson, position: string) => void;
}

/** Põe uma pessoa num departamento: escolhe-se quem é e a função que passa a ter lá. */
export const AssignDialog: React.FC<AssignDialogProps> = ({
  department,
  people,
  positions,
  isAdminPosition,
  isAdminKnown,
  isPending,
  onClose,
  onSubmit,
}) => {
  const id = useId();
  const [personId, setPersonId] = useState('');
  const [positionId, setPositionId] = useState('');
  const candidates = people.filter(p => !sameText(p.department, department.name));
  const person = candidates.find(p => p.id === personId);
  const position = positions.find(p => p.id === positionId);
  return (
    <FormDialog
      title={`Adicionar a ${department.name}`}
      submitLabel="Adicionar"
      isPending={isPending}
      canSubmit={!!person && !!position}
      onClose={onClose}
      onSubmit={() => person && position && onSubmit(person, position.name)}
    >
      <Field label="Pessoa" htmlFor={`${id}-person`}>
        <select
          id={`${id}-person`}
          className={SELECT}
          value={personId}
          onChange={event => setPersonId(event.target.value)}
        >
          <option value="">Escolher</option>
          {candidates.map(p => (
            <option key={p.id} value={p.id}>
              {p.companies?.name ? `${p.name} (${p.companies.name})` : p.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label="Função"
        htmlFor={`${id}-position`}
        hint={
          !position
            ? undefined
            : !isAdminKnown
              ? 'A pessoa passa a ver e a fazer o que esta função permite.'
              : isAdminPosition(position.id)
                ? 'Esta função dá acesso de administrador.'
                : undefined
        }
      >
        <select
          id={`${id}-position`}
          className={SELECT}
          value={positionId}
          onChange={event => setPositionId(event.target.value)}
        >
          <option value="">Escolher</option>
          {positions.map(p => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      {positions.length === 0 && (
        <p className="text-[13px] leading-5 text-rz-muted">
          Este departamento ainda não tem funções. Crie-as em Funções e permissões.
        </p>
      )}
    </FormDialog>
  );
};
