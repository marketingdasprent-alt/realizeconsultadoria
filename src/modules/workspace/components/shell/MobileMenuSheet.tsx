import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useWorkspace } from '../../context/workspaceContext';
import { MANAGEMENT_LABEL, useAdminMenu } from '../../hooks/useManagementGroup';
import { SETTINGS_MODULE, WORKSPACE_GROUPS, modulePath } from '../../lib/navigation';
import { AdminCompanyScope } from '@/components/layout/AdminCompanyScope';
import { ModuleIcon } from '../ModuleIcon';

interface MobileMenuSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tickets novos e respostas por ver. */
  ticketsUnread?: number;
}

/** Menu completo no telemóvel: todos os módulos em mosaicos, por grupo. */
export const MobileMenuSheet: React.FC<MobileMenuSheetProps> = ({
  open,
  onOpenChange,
  ticketsUnread = 0,
}) => {
  const { basePath } = useWorkspace();
  const groups = [
    ...useAdminMenu(WORKSPACE_GROUPS),
    { label: 'Conta', modules: [SETTINGS_MODULE] },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="rz-scroll max-h-[85vh] overflow-y-auto rounded-t-[32px] border-0 bg-rz-canvas px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-3"
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-rz-line" aria-hidden />
        <SheetTitle className="mb-4 px-1 text-xl font-extrabold">Todas as ferramentas</SheetTitle>
        <div className="-mx-3 -mt-2 mb-1">
          <AdminCompanyScope tone="light" onChosen={() => onOpenChange(false)} />
        </div>
        <div className="space-y-5">
          {groups.map(group => (
            <section
              key={group.label}
              className={cn(
                group.label === MANAGEMENT_LABEL &&
                  'rounded-[24px] bg-amber-50 p-2 ring-1 ring-amber-200 dark:bg-amber-300/[0.08] dark:ring-amber-200/20'
              )}
            >
              <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-rz-muted">
                {group.label}
                {group.label === MANAGEMENT_LABEL && ' · só administradores'}
              </p>
              <div className="grid grid-cols-4 gap-2">
                {group.modules.map(module => (
                  <Link
                    key={module.key}
                    to={modulePath(basePath, module)}
                    onClick={() => onOpenChange(false)}
                    className="flex flex-col items-center gap-1.5 rounded-2xl bg-white px-1 py-3 text-center shadow-rz-soft active:scale-95"
                  >
                    <span className="relative">
                      <ModuleIcon module={module} size="md" />
                      {module.key === 'tickets' && ticketsUnread > 0 && (
                        <span className="absolute -right-2 -top-1.5 min-w-[20px] rounded-full bg-rose-500 px-1 text-center text-[11px] font-bold leading-5 text-white ring-2 ring-white">
                          {ticketsUnread > 99 ? '99+' : ticketsUnread}
                          <span className="sr-only"> por ler</span>
                        </span>
                      )}
                    </span>
                    <span className="line-clamp-2 break-words px-0.5 text-[11px] font-semibold leading-tight">
                      {module.label}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
};
