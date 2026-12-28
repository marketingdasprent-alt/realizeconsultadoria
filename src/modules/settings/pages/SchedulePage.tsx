import React, { useState } from 'react';
import { scheduleProblem, type WorkSchedule } from '@/modules/timeclock/services/scheduleService';
import { ScheduleForm } from '../components/account/ScheduleForm';
import { ScheduleWeek } from '../components/account/ScheduleWeek';
import { SettingsButton } from '../components/controls';
import { LoadError, SettingsPage, Skeleton } from '../components/primitives';
import { useMySchedule } from '../hooks/useMySchedule';

/** Horário: o Realize avisa 5 minutos antes e 5 depois de cada hora, se faltar picar. */
const SchedulePage: React.FC = () => {
  const { saved, isError, refetch, save } = useMySchedule();
  const [draft, setDraft] = useState<WorkSchedule | null>(null);
  const schedule = draft ?? saved;
  const problem = schedule && scheduleProblem(schedule);

  return (
    <SettingsPage
      title="Horário"
      action={
        <SettingsButton
          tone="primary"
          isPending={save.isPending}
          disabled={!schedule || Boolean(problem)}
          onClick={() => schedule && save.mutate(schedule)}
        >
          Guardar horário
        </SettingsButton>
      }
    >
      {isError && <LoadError what="o seu horário" onRetry={() => void refetch()} />}
      {!schedule && !isError && <Skeleton rows={3} />}
      {schedule && (
        <>
          <p className="mb-6 max-w-[64ch] text-rz-muted">
            O Realize avisa-o 5 minutos antes e 5 minutos depois de cada hora, se ainda não tiver
            picado.
          </p>
          <ScheduleForm
            schedule={schedule}
            onChange={patch => setDraft({ ...schedule, ...patch })}
          />
          {problem && (
            <p role="alert" className="mt-4 text-rose-600 dark:text-rose-400">
              {problem}
            </p>
          )}
          <ScheduleWeek schedule={schedule} />
        </>
      )}
    </SettingsPage>
  );
};

export default SchedulePage;
