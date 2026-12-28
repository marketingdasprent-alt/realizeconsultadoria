import React from 'react';
import { Link } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import { sameText } from '@/lib/text';
import type { SettingsPerson } from '../../hooks/usePeople';
import { SCOPE_TEXT, type AdminScope } from '../../lib/functionAccess';
import { SCOPE_ICONS } from '../../lib/icons';
import { SELECT } from '../../lib/styles';
import { DepartmentIcon, PersonAvatar } from '../primitives';

interface PersonRowProps {
  person: SettingsPerson;
  /** O que distingue esta linha (ficha inativa, função adicional). */
  note: string | null;
  photo: string | null;
  positions: { id: string; name: string }[];
  /** Alcance de administração; null = só os próprios dados; undefined = quem vê não pode saber. */
  scope: AdminScope | null | undefined;
  canEdit: boolean;
  isSaving: boolean;
  onChangeFunction: (position: string) => void;
}

const PersonScope: React.FC<{ scope: AdminScope | null }> = ({ scope }) => {
  const Icon = scope ? SCOPE_ICONS[scope] : UserRound;
  return (
    <span className={scope ? 'flex items-center gap-2' : 'flex items-center gap-2 text-rz-muted'}>
      <Icon className="h-4 w-4 shrink-0 text-rz-muted" strokeWidth={1.75} aria-hidden />
      {scope ? SCOPE_TEXT[scope].label : 'Só os próprios dados'}
    </span>
  );
};

/** Uma pessoa: na tabela em ecrãs largos, em bloco no telemóvel. */
export const PersonRow: React.FC<PersonRowProps> = ({
  person,
  note,
  photo,
  positions,
  scope,
  canEdit,
  isSaving,
  onChangeFunction,
}) => {
  const current = positions.find(p => sameText(p.name, person.position));
  return (
    <tr className="border-b border-rz-line max-md:block max-md:py-4 md:[&>td]:py-3 md:[&>td]:pr-3">
      <td className="max-md:block">
        <Link
          to={ROUTES.ADMIN.EMPLOYEE_EDIT.replace(':id', person.id)}
          className="flex min-w-0 items-center gap-3 rounded-lg hover:text-rz-primary"
        >
          <PersonAvatar name={person.name} department={person.department} photo={photo} />
          <span className="min-w-0">
            <span className="block break-words leading-5">{person.name}</span>
            <span className="block break-words text-[13px] leading-5 text-rz-muted">
              {person.companies?.name ?? 'Sem empresa'}
            </span>
            {note && <span className="block break-words text-[13px] leading-5">{note}</span>}
          </span>
        </Link>
      </td>
      <td className="max-md:mt-3 max-md:block max-md:pl-11">
        <span className="flex items-center gap-2">
          {person.department && <DepartmentIcon name={person.department} className="h-4 w-4" />}
          {person.department || <span className="text-rz-muted">Sem departamento</span>}
        </span>
      </td>
      <td className="max-md:mt-2 max-md:block max-md:pl-11">
        {canEdit ? (
          <select
            aria-label={`Função de ${person.name}`}
            value={current?.name ?? person.position ?? ''}
            disabled={isSaving}
            onChange={event => onChangeFunction(event.target.value)}
            className={`${SELECT} max-md:h-11`}
          >
            {!current && (
              <option value={person.position ?? ''} disabled>
                {person.position || 'Sem função'}
              </option>
            )}
            {positions.map(p => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        ) : (
          person.position || <span className="text-rz-muted">Sem função</span>
        )}
      </td>
      {scope !== undefined && (
        <td className="max-md:mt-2 max-md:block max-md:pl-11">
          <PersonScope scope={scope} />
        </td>
      )}
    </tr>
  );
};
