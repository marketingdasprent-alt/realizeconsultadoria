import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Key,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import EmployeeAvisoDialog from '@/components/admin/EmployeeAvisoDialog';
import ChangeEmployeePasswordDialog from '@/components/admin/ChangeEmployeePasswordDialog';
import ResendInviteSuccessDialog from '@/components/admin/ResendInviteSuccessDialog';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { useEmployeeProfileActions } from '../../hooks/useEmployeeProfileActions';
import { useMoveAccess } from '../../hooks/useCompanyMembership';
import { MoveEmployeesDialog } from '../employees/MoveEmployeesDialog';
import type { EmployeeRecord } from './EmployeeGeneralTab';

interface EmployeeActionsMenuProps {
  employee: EmployeeRecord;
  onChanged: () => void;
}

/**
 * Menu «Mais ações» de um colaborador (avisos, senha, convite, mover de empresa, ativar ou
 * desativar), com os diálogos que abre. Cada ação respeita o alcance da permissão.
 */
export const EmployeeActionsMenu = ({ employee, onChanged }: EmployeeActionsMenuProps) => {
  const { canExecuteTopicFor } = useAdminPermissions();
  // Cada ação respeita o alcance (com "Só a minha equipa", só para quem está abaixo na chefia).
  const canExecuteTopic = (moduleKey: string, topicKey: string) =>
    canExecuteTopicFor(moduleKey, topicKey, employee.id);
  const actions = useEmployeeProfileActions(employee, onChanged);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const moveAccess = useMoveAccess();
  // Só quem administra a empresa atual da ficha, e se houver outra empresa para onde mover.
  const canEdit = canExecuteTopic('employees', 'edit');
  const canMove = canEdit && employee.is_active && moveAccess.canOfferMove(employee);
  const canResetPassword = canExecuteTopic('employees', 'reset_password');
  const canNotify = canExecuteTopic('employees', 'notifications');
  // Sem nenhuma ação permitida, o botão não aparece (abriria um menu vazio)
  if (!canNotify && !canResetPassword && !canEdit) return null; // «mover» também exige editar

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-rz-muted ring-1 ring-rz-line transition-colors hover:bg-rz-canvas hover:text-rz-ink"
            aria-label="Mais ações"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {canNotify && (
            <DropdownMenuItem onClick={() => setNoticesOpen(true)}>
              <AlertTriangle className="mr-2 h-4 w-4" /> Avisos
            </DropdownMenuItem>
          )}
          {canResetPassword && (
            <>
              <DropdownMenuItem onClick={() => setPasswordOpen(true)}>
                <Key className="mr-2 h-4 w-4" /> Definir nova senha
              </DropdownMenuItem>
              <DropdownMenuItem onClick={actions.resendInvite} disabled={actions.isResending}>
                {actions.isResending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Re-enviar convite
              </DropdownMenuItem>
            </>
          )}
          {canMove && (
            <DropdownMenuItem onClick={() => setMoveOpen(true)}>
              <ArrowRightLeft className="mr-2 h-4 w-4" /> Mover para empresa…
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem onClick={actions.toggleStatus} disabled={actions.isToggling}>
              {employee.is_active ? (
                <>
                  <UserX className="mr-2 h-4 w-4" /> Desativar colaborador
                </>
              ) : (
                <>
                  <UserCheck className="mr-2 h-4 w-4" /> Ativar colaborador
                </>
              )}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <EmployeeAvisoDialog
        open={noticesOpen}
        onOpenChange={setNoticesOpen}
        employeeId={employee.id}
        employeeName={employee.name}
      />
      <ChangeEmployeePasswordDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        employeeId={employee.id}
        employeeName={employee.name}
      />
      <MoveEmployeesDialog
        employees={
          moveOpen
            ? [
                {
                  id: employee.id,
                  name: employee.name,
                  company_id: employee.company_id,
                  user_id: employee.user_id,
                  is_active: employee.is_active,
                  companyName: employee.companies?.name,
                },
              ]
            : null
        }
        onClose={() => setMoveOpen(false)}
        onMoved={onChanged}
      />
      <ResendInviteSuccessDialog
        open={!!actions.invitePassword}
        onOpenChange={open => !open && actions.clearInvite()}
        employeeName={employee.name}
        newPassword={actions.invitePassword || ''}
      />
    </>
  );
};
