import React, { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { EventDialog } from '@/modules/calendar/components/EventDialog';
import { useCreateEvent } from '@/modules/calendar/hooks/useCalendar';
import { employeeProfileService } from '@/modules/employee/services/employeeProfileService';
import { TaskFormDialog } from '@/modules/tasks/components/TaskFormDialog';
import { useTasks } from '@/modules/tasks/hooks/useTasks';
import {
  WorkspaceContext,
  useWorkspace,
  type WorkspaceContextValue,
} from '@/modules/workspace/context/workspaceContext';
import { htmlToText, nameOf } from '../lib/mailFormat';
import type { MailMessage } from '../types';

export interface MailConversion {
  kind: 'task' | 'event';
  message: MailMessage;
}

interface ConversionProps {
  value: MailConversion | null;
  onClose: () => void;
}

const describe = (message: MailMessage) =>
  `${(message.text ?? htmlToText(message.html ?? '')).trim().slice(0, 1500)}

— Email de ${nameOf(message.from)}`.trim();

const Dialogs: React.FC<ConversionProps> = ({ value, onClose }) => {
  const tasks = useTasks();
  const createEvent = useCreateEvent();
  const message = value?.message;
  const subject = (message?.subject || 'Email').slice(0, 120);

  return (
    <>
      <TaskFormDialog
        open={value?.kind === 'task'}
        onOpenChange={open => !open && onClose()}
        title="Criar tarefa a partir do email"
        initial={
          message
            ? {
                title: subject,
                description: describe(message),
                sourceType: 'email',
                sourceRef: `${message.accountId}:${message.id}`,
              }
            : undefined
        }
        onSave={tasks.create}
      />
      <EventDialog
        open={value?.kind === 'event'}
        onOpenChange={open => !open && onClose()}
        initial={message ? { title: subject, description: describe(message) } : undefined}
        onSave={createEvent}
      />
    </>
  );
};

/**
 * Na app de email a sessão só traz a conta (sem empresa nem colegas): ao criar, carrega a ficha
 * de colaborador e dá às janelas de tarefa e evento o mesmo contexto que têm no Realize.
 */
const WithEmployee: React.FC<{ onMissing: () => void; children: React.ReactNode }> = ({
  onMissing,
  children,
}) => {
  const outer = useWorkspace();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['mail', 'workspace-user', outer.user.userId],
    queryFn: async () => {
      const { data, error } = await employeeProfileService.getCurrent();
      if (error) throw error;
      return data;
    },
    staleTime: 10 * 60_000,
    retry: 1,
  });
  // A ficha tem de ser da conta desta sessão (se a conta mudou, a resposta é da anterior).
  const employee = data?.employee?.user_id === outer.user.userId ? data.employee : null;
  const value = useMemo<WorkspaceContextValue | null>(
    () =>
      employee && {
        ...outer,
        mailOnly: false,
        user: {
          userId: outer.user.userId,
          employeeId: employee.id,
          companyId: employee.company_id,
          name: employee.name,
          email: employee.email || outer.user.email,
          position: employee.position,
          department: employee.department,
          companyName: employee.companies?.name ?? null,
          phone: employee.phone,
          hireDate: employee.hire_date,
        },
      },
    [outer, employee]
  );

  useEffect(() => {
    if (isLoading || value) return;
    toast(
      isError
        ? {
            title: 'Não foi possível abrir',
            description: 'Verifique a ligação à internet e tente outra vez.',
            variant: 'destructive',
          }
        : {
            title: 'Sem ficha de colaborador',
            description:
              'Para criar tarefas e eventos, a sua conta do Realize tem de estar ligada a um colaborador.',
            variant: 'destructive',
          }
    );
    onMissing();
  }, [isLoading, isError, value, onMissing]);

  if (isLoading)
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
        <Loader2 className="h-7 w-7 animate-spin text-white" aria-label="A carregar" />
      </div>
    );
  if (!value) return null;
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

/** Transformar um email em tarefa ou evento (briefing §9), com o assunto e o texto. */
export const MailToTaskOrEvent: React.FC<ConversionProps> = ({ value, onClose }) => {
  const { mailOnly } = useWorkspace();
  if (!mailOnly) return <Dialogs value={value} onClose={onClose} />;
  // App de email: só quando se cria (não carrega tarefas nem a ficha sem precisar).
  if (!value) return null;
  return (
    <WithEmployee onMissing={onClose}>
      <Dialogs value={value} onClose={onClose} />
    </WithEmployee>
  );
};
