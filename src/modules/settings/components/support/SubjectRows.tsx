import React from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PRIORITY_LABEL } from '../../lib/supportPriority';
import type { SupportSubject, SupportTeam } from '../../services/supportSettingsService';
import { SettingsSwitch } from '../controls';
import { ItemMenu } from '../ItemMenu';
import { DepartmentIcon } from '../primitives';

interface SubjectRowsProps {
  teams: SupportTeam[];
  subjects: SupportSubject[];
  isSaving: boolean;
  onEdit: (subject: SupportSubject) => void;
  onToggle: (subject: SupportSubject) => void;
  onMove: (items: SupportSubject[], index: number, direction: -1 | 1) => void;
  onDelete: (subject: SupportSubject) => void;
}

/** Cada assunto e o departamento que o recebe, pela ordem dos departamentos. */
export const SubjectRows: React.FC<SubjectRowsProps> = ({
  teams,
  subjects,
  isSaving,
  onEdit,
  onToggle,
  onMove,
  onDelete,
}) => {
  const known = new Set(teams.map(team => team.id));
  const groups = [
    ...teams.map(team => ({ team, items: subjects.filter(s => s.department_id === team.id) })),
    { team: null, items: subjects.filter(s => !s.department_id || !known.has(s.department_id)) },
  ];
  return (
    <ul>
      {groups.flatMap(({ team, items }) =>
        items.map((subject, index) => (
          <li
            key={subject.id}
            className="grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 border-b border-rz-line py-2 md:grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)_auto_auto]"
          >
            <div className={cn('min-w-0', !subject.is_active && 'text-rz-muted')}>
              <p className="break-words">{subject.label}</p>
              <p className="text-[13px] leading-5 text-rz-muted">
                Prioridade {PRIORITY_LABEL[subject.default_priority ?? ''] ?? 'média'}
              </p>
            </div>
            <ArrowRight
              className="h-4 w-4 text-rz-muted max-md:hidden"
              strokeWidth={1.75}
              aria-hidden
            />
            <div className="flex min-w-0 items-center gap-2 max-md:col-start-1 max-md:row-start-2 max-md:text-[13px]">
              {team ? (
                <>
                  <DepartmentIcon name={team.name} className="h-4 w-4" />
                  <span className="min-w-0 break-words">{team.name}</span>
                </>
              ) : (
                <span className="text-rz-muted">Sem departamento</span>
              )}
            </div>
            <ItemMenu
              name={subject.label}
              onEdit={() => onEdit(subject)}
              onUp={index > 0 ? () => onMove(items, index, -1) : undefined}
              onDown={index < items.length - 1 ? () => onMove(items, index, 1) : undefined}
              onDelete={() => onDelete(subject)}
            />
            <SettingsSwitch
              checked={!!subject.is_active}
              disabled={isSaving}
              onCheckedChange={() => onToggle(subject)}
              label={`${subject.label} disponível nos pedidos novos`}
            />
          </li>
        ))
      )}
    </ul>
  );
};
