import React from 'react';
import { useDepartmentMembers } from '@/modules/support/hooks/useDepartmentMembers';
import type { SupportTeam } from '../../services/supportSettingsService';
import { SettingsSwitch } from '../controls';
import { ItemMenu } from '../ItemMenu';
import { DepartmentIcon, PersonAvatar } from '../primitives';

const FIRST = 5;

interface TeamPeopleProps {
  team: SupportTeam;
  onManage: () => void;
}

/** Quem responde: as primeiras pessoas e quantas mais há. */
const TeamPeople: React.FC<TeamPeopleProps> = ({ team, onManage }) => {
  const { roster } = useDepartmentMembers(team.id, team.name);
  if (roster.isLoading) return <p className="text-[13px] text-rz-muted">A carregar</p>;
  if (!roster.data) {
    return (
      <p role="alert" className="text-[13px] text-rz-muted">
        Não foi possível carregar as pessoas.
      </p>
    );
  }
  const { members } = roster.data;
  return (
    <button
      type="button"
      onClick={onManage}
      aria-label={`Escolher quem responde em ${team.name}`}
      className="block w-full rounded-lg text-left hover:text-rz-primary"
    >
      {members.length === 0 ? (
        <span className="text-[13px] leading-5 text-rz-muted">
          Ninguém escolhido. Respondem os administradores de cada empresa.
        </span>
      ) : (
        <>
          <span className="flex -space-x-1.5">
            {members.slice(0, FIRST).map(member => (
              <PersonAvatar
                key={member.user_id}
                size="sm"
                name={member.name}
                department={team.name}
                className="ring-2 ring-rz-canvas"
              />
            ))}
          </span>
          <span className="mt-2 block text-[13px] leading-5 text-rz-muted">
            {members
              .slice(0, 3)
              .map(member => member.name.split(' ')[0])
              .join(', ')}
            {members.length > 3 && ` e mais ${members.length - 3}`}
          </span>
        </>
      )}
    </button>
  );
};

interface TeamStripProps {
  teams: SupportTeam[];
  canManageMembers: boolean;
  isSaving: boolean;
  onPeople: (team: SupportTeam) => void;
  onEdit: (team: SupportTeam) => void;
  onToggle: (team: SupportTeam) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onDelete: (team: SupportTeam) => void;
}

/** Os departamentos que respondem, lado a lado, com as suas pessoas. */
export const TeamStrip: React.FC<TeamStripProps> = ({
  teams,
  canManageMembers,
  isSaving,
  onPeople,
  onEdit,
  onToggle,
  onMove,
  onDelete,
}) => (
  <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
    {teams.map((team, index) => (
      <li key={team.id} className="border-b border-rz-line py-4">
        <div className="flex items-center gap-2">
          <DepartmentIcon name={team.name} />
          <h3 className="min-w-0 flex-1 break-words font-semibold leading-5">{team.name}</h3>
          <SettingsSwitch
            checked={!!team.is_active}
            disabled={isSaving}
            onCheckedChange={() => onToggle(team)}
            label={`${team.name} recebe pedidos`}
          />
          <ItemMenu
            name={team.name}
            onPeople={canManageMembers ? () => onPeople(team) : undefined}
            onEdit={() => onEdit(team)}
            onUp={index > 0 ? () => onMove(index, -1) : undefined}
            onDown={index < teams.length - 1 ? () => onMove(index, 1) : undefined}
            onDelete={() => onDelete(team)}
          />
        </div>
        {team.description && (
          <p className="mt-1 text-[13px] leading-5 text-rz-muted">{team.description}</p>
        )}
        {canManageMembers && (
          <div className="mt-3">
            <TeamPeople team={team} onManage={() => onPeople(team)} />
          </div>
        )}
      </li>
    ))}
  </ul>
);
