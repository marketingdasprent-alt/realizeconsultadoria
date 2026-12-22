import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WorkspaceContext,
  type WorkspaceContextValue,
} from '@/modules/workspace/context/workspaceContext';

// «Criar tarefa» e «Criar evento» a partir de um email na app de email (contas do Realize).
const { toast, getCurrent } = vi.hoisted(() => ({ toast: vi.fn(), getCurrent: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ toast, useToast: () => ({ toast }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/modules/employee/services/employeeProfileService', () => ({
  employeeProfileService: { getCurrent },
}));
vi.mock('@/modules/tasks/hooks/useTasks', () => ({ useTasks: () => ({ create: vi.fn() }) }));
vi.mock('@/modules/calendar/hooks/useCalendar', () => ({ useCreateEvent: () => vi.fn() }));
// As janelas mostram com que conta e empresa iam criar.
vi.mock('@/modules/tasks/components/TaskFormDialog', async () => {
  const { useWorkspace } = await import('@/modules/workspace/context/workspaceContext');
  return {
    TaskFormDialog: ({ open }: { open: boolean }) => {
      const { user, mailOnly } = useWorkspace();
      return open ? (
        <div>{`tarefa ${user.userId} ${user.companyId} ${mailOnly ? 'só email' : 'realize'}`}</div>
      ) : null;
    },
  };
});
vi.mock('@/modules/calendar/components/EventDialog', async () => {
  const { useWorkspace } = await import('@/modules/workspace/context/workspaceContext');
  return {
    EventDialog: ({ open }: { open: boolean }) => {
      const { user } = useWorkspace();
      return open ? <div>{`evento ${user.companyId}`}</div> : null;
    },
  };
});
vi.mock('../../hooks/useAccountFolders', () => ({ useAccountFolders: () => [] }));
vi.mock('../../hooks/useFolderActions', () => ({ useFolderActions: () => ({ create: vi.fn() }) }));

import { MailContextMenu } from '../MailContextMenu';
import { MailToTaskOrEvent } from '../MailToTaskOrEvent';

const workspace = (over: Partial<WorkspaceContextValue> = {}): WorkspaceContextValue => ({
  user: {
    userId: 'u1',
    employeeId: '',
    companyId: '',
    name: 'Conta',
    email: 'eu@realize.pt',
    position: null,
    department: null,
    companyName: null,
    phone: null,
    hireDate: null,
  },
  basePath: '',
  isPreview: false,
  mailOnly: true,
  onLogout: vi.fn(),
  onChangePassword: vi.fn(),
  ...over,
});

const mail = {
  id: 'm1',
  accountId: 'acc',
  subject: 'Reunião',
  from: { name: 'Ana', email: 'ana@cliente.pt' },
  starred: false,
  unread: false,
} as never;

const wrap = (ws: WorkspaceContextValue, ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}
    >
      <WorkspaceContext.Provider value={ws}>{ui}</WorkspaceContext.Provider>
    </QueryClientProvider>
  );

const employee = (over: Record<string, unknown> = {}) => ({
  data: {
    employee: {
      id: 'e1',
      user_id: 'u1',
      company_id: 'c1',
      name: 'Thiago',
      email: 'thiago@realize.pt',
      position: null,
      department: null,
      companies: { name: 'Realize' },
      phone: null,
      hire_date: null,
      ...over,
    },
    email: 'eu@realize.pt',
  },
  error: null,
});

beforeEach(() => {
  toast.mockClear();
  getCurrent.mockReset();
});

describe('Clique direito num email, na app de email', () => {
  const openMenu = (ws: WorkspaceContextValue) => {
    wrap(
      ws,
      <MailContextMenu
        mail={mail}
        targets={[mail]}
        accounts={[]}
        onOpen={vi.fn()}
        onChange={vi.fn()}
        onMove={vi.fn()}
        onAction={vi.fn()}
      >
        <div>linha do email</div>
      </MailContextMenu>
    );
    fireEvent.contextMenu(screen.getByText('linha do email'));
  };

  it('conta do Realize: tem «Criar tarefa» e «Criar evento»', async () => {
    openMenu(workspace({ tasksFromMail: true }));
    expect(await screen.findByText('Criar tarefa')).toBeInTheDocument();
    expect(screen.getByText('Criar evento')).toBeInTheDocument();
  });

  it('cliente de fora ou posto: sem tarefa nem evento', async () => {
    openMenu(workspace());
    expect(await screen.findByText('Responder')).toBeInTheDocument();
    expect(screen.queryByText('Criar tarefa')).not.toBeInTheDocument();
    expect(screen.queryByText('Criar evento')).not.toBeInTheDocument();
  });
});

describe('Criar tarefa ou evento a partir do email', () => {
  const task = { kind: 'task' as const, message: { id: 'm1', accountId: 'acc' } as never };
  const event = { kind: 'event' as const, message: { id: 'm1', accountId: 'acc' } as never };

  it('app de email: carrega a ficha e cria com a empresa do colaborador', async () => {
    getCurrent.mockResolvedValue(employee());
    wrap(workspace({ tasksFromMail: true }), <MailToTaskOrEvent value={task} onClose={vi.fn()} />);
    expect(await screen.findByText('tarefa u1 c1 realize')).toBeInTheDocument();
    expect(getCurrent).toHaveBeenCalledTimes(1);
  });

  it('evento também recebe a empresa', async () => {
    getCurrent.mockResolvedValue(employee());
    wrap(workspace({ tasksFromMail: true }), <MailToTaskOrEvent value={event} onClose={vi.fn()} />);
    expect(await screen.findByText('evento c1')).toBeInTheDocument();
  });

  it('sem ficha de colaborador: avisa e fecha, sem abrir a janela', async () => {
    getCurrent.mockResolvedValue({ data: { employee: null, email: 'x' }, error: null });
    const onClose = vi.fn();
    wrap(workspace({ tasksFromMail: true }), <MailToTaskOrEvent value={task} onClose={onClose} />);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.mock.calls.at(-1)![0].title).toBe('Sem ficha de colaborador');
    expect(screen.queryByText(/^tarefa/)).not.toBeInTheDocument();
  });

  it('ficha de outra conta (a sessão mudou): não a usa', async () => {
    getCurrent.mockResolvedValue(employee({ user_id: 'outra' }));
    const onClose = vi.fn();
    wrap(workspace({ tasksFromMail: true }), <MailToTaskOrEvent value={task} onClose={onClose} />);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByText(/^tarefa/)).not.toBeInTheDocument();
  });

  it('falha de ligação: avisa para tentar outra vez e fecha', async () => {
    getCurrent.mockResolvedValue({ data: null, error: new Error('rede') });
    const onClose = vi.fn();
    wrap(workspace({ tasksFromMail: true }), <MailToTaskOrEvent value={task} onClose={onClose} />);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.mock.calls.at(-1)![0].title).toBe('Não foi possível abrir');
  });

  it('sem nada a criar: não carrega a ficha', () => {
    wrap(workspace({ tasksFromMail: true }), <MailToTaskOrEvent value={null} onClose={vi.fn()} />);
    expect(getCurrent).not.toHaveBeenCalled();
  });

  it('no Realize: usa a sessão que já tem, sem carregar a ficha', () => {
    const ws = workspace({ mailOnly: false });
    ws.user.companyId = 'c9';
    wrap(ws, <MailToTaskOrEvent value={task} onClose={vi.fn()} />);
    expect(screen.getByText('tarefa u1 c9 realize')).toBeInTheDocument();
    expect(getCurrent).not.toHaveBeenCalled();
  });
});
