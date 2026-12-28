import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SettingsPerson } from '../../hooks/usePeople';
import type { DepartmentNode } from '../../lib/departments';
import { ItemMenu } from '../ItemMenu';
import { DepartmentIcon, PersonAvatar } from '../primitives';

const FIRST = 6;

export interface DepartmentActions {
  photoOf: (userId: string | null) => string | null;
  onRename: (department: { id: string; name: string }) => void;
  onDelete: (department: { id: string; name: string }) => void;
  onAdd: (department: { id: string; name: string }) => void;
  canManage: boolean;
  canAdd: boolean;
}

interface PersonLineProps {
  person: SettingsPerson;
  photo: string | null;
  department: string;
}

const PersonLine: React.FC<PersonLineProps> = ({ person, photo, department }) => (
  <div className="flex items-center gap-3">
    <PersonAvatar size="sm" name={person.name} department={department} photo={photo} />
    <div className="min-w-0">
      <p className="break-words leading-5">{person.name}</p>
      <p className="break-words text-[13px] leading-5 text-rz-muted">
        {person.position || 'Sem função'}
      </p>
    </div>
  </div>
);

interface DepartmentBoxProps {
  node: DepartmentNode<SettingsPerson>;
  actions: DepartmentActions;
  className?: string;
}

/** Caixa do departamento com quem o lidera. */
export const DepartmentBox: React.FC<DepartmentBoxProps> = ({ node, actions, className }) => (
  <div className={cn('rounded-xl border border-rz-line p-3', className)}>
    <div className="flex min-h-9 items-center gap-2">
      <DepartmentIcon name={node.name} />
      <h2 className="min-w-0 flex-1 break-words font-semibold leading-5">{node.name}</h2>
      {actions.canManage && (
        <ItemMenu
          name={node.name}
          onEdit={() => actions.onRename(node)}
          onDelete={() => actions.onDelete(node)}
        />
      )}
    </div>
    <div className="mt-2 space-y-3">
      {node.leads.map(person => (
        <PersonLine
          key={person.id}
          person={person}
          department={node.name}
          photo={actions.photoOf(person.user_id)}
        />
      ))}
      {node.leads.length === 0 && (
        <p className="text-[13px] leading-5 text-rz-muted">Sem responsável</p>
      )}
    </div>
  </div>
);

/** As pessoas do departamento por baixo da caixa: as primeiras e, a pedido, todas. */
export const DepartmentMembers: React.FC<DepartmentBoxProps> = ({ node, actions, className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const members = isOpen ? node.members : node.members.slice(0, FIRST);
  const link =
    'flex min-h-9 w-full items-center gap-3 rounded-lg text-left text-rz-muted hover:text-rz-ink';
  return (
    <div className={cn('space-y-3 px-3 pt-3', className)}>
      {members.map(person => (
        <PersonLine
          key={person.id}
          person={person}
          department={node.name}
          photo={actions.photoOf(person.user_id)}
        />
      ))}
      {node.members.length > FIRST && (
        <button type="button" className={link} onClick={() => setIsOpen(open => !open)}>
          {isOpen ? 'Mostrar menos' : `Ver mais ${node.members.length - FIRST}`}
        </button>
      )}
      {actions.canAdd && (
        <button
          type="button"
          className={link}
          onClick={() => actions.onAdd(node)}
          aria-label={`Adicionar pessoa a ${node.name}`}
        >
          <span className="flex w-7 justify-center">
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          </span>
          Adicionar
        </button>
      )}
    </div>
  );
};
