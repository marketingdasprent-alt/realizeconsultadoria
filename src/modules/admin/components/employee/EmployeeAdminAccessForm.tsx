import React from 'react';
import { Link } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { ROUTES } from '@/lib/constants';
import { useEmployeeAdminAccess } from '../../hooks/useEmployeeAdminAccess';

interface EmployeeAdminAccessFormProps {
  employee: { id: string; user_id: string | null };
  /** A ficha de quem está a ver: mostra o estado, mas não deixa mudar. */
  isSelf: boolean;
  onChanged: () => void;
}

const PRIMARY =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-rz-primary px-4 text-[13px] font-bold text-white disabled:opacity-50';
const SECONDARY =
  'inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold text-rz-muted hover:bg-rz-canvas disabled:opacity-50';

/** "É administrador" na própria conta do colaborador, com os grupos de acesso. */
export const EmployeeAdminAccessForm: React.FC<EmployeeAdminAccessFormProps> = ({
  employee,
  isSelf,
  onChanged,
}) => {
  const access = useEmployeeAdminAccess(employee, true, onChanged);
  const switchId = `admin-access-${employee.id}`;

  if (access.isLoading) {
    return <Loader2 className="mx-auto my-6 h-6 w-6 animate-spin text-rz-primary" />;
  }
  if (access.loadError) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700">
        <span className="flex-1">Não foi possível carregar o acesso de administrador.</span>
        <button type="button" onClick={access.retry} className="font-semibold underline">
          Tentar outra vez
        </button>
      </div>
    );
  }

  const disabled = isSelf || access.isSaving;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-rz-canvas px-3 py-2.5">
        <ShieldCheck
          className={`h-5 w-5 shrink-0 ${access.savedIsAdmin ? 'text-emerald-600' : 'text-rz-muted'}`}
          aria-hidden
        />
        <label htmlFor={switchId} className="min-w-0 flex-1 cursor-pointer">
          <span className="block text-[14px] font-semibold">É administrador</span>
          <span className="block text-[12.5px] text-rz-muted">
            {access.savedIsAdmin
              ? 'Entra no admin com o mesmo login, pelo botão do topo.'
              : 'Sem acesso ao admin.'}
          </span>
        </label>
        <Switch
          id={switchId}
          checked={access.isAdmin}
          onCheckedChange={access.setIsAdmin}
          disabled={disabled}
        />
      </div>

      {isSelf && (
        <p className="px-1 text-[12.5px] text-rz-muted">
          Não pode alterar o seu próprio acesso. Peça a outro super admin.
        </p>
      )}

      {access.isAdmin && (
        <fieldset className="space-y-1" disabled={disabled}>
          <legend className="px-1 pb-1 text-[13px] font-semibold">
            Grupos de acesso{' '}
            <span className="font-normal text-rz-muted">(definem o que pode ver e fazer)</span>
          </legend>
          {access.groups.length === 0 ? (
            <p className="px-1 text-[12.5px] text-rz-muted">
              Não há grupos ativos. Crie um em{' '}
              <Link
                to={`${ROUTES.ADMIN.SETTINGS}?tab=groups`}
                className="font-semibold text-rz-primary"
              >
                Definições → Grupos
              </Link>
              .
            </p>
          ) : (
            access.groups.map(group => {
              const id = `admin-group-${employee.id}-${group.id}`;
              return (
                <label
                  key={group.id}
                  htmlFor={id}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl px-3 py-2 hover:bg-rz-canvas"
                >
                  <Checkbox
                    id={id}
                    className="mt-0.5"
                    checked={access.groupIds.includes(group.id)}
                    onCheckedChange={checked => access.toggleGroup(group.id, checked === true)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold">
                      {group.name}
                      {group.isSuperAdmin && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Acesso total
                        </span>
                      )}
                    </span>
                    {group.description && (
                      <span className="block text-[12.5px] text-rz-muted">{group.description}</span>
                    )}
                  </span>
                </label>
              );
            })
          )}
          {access.missingGroup && access.groups.length > 0 && (
            <p className="px-1 text-[12.5px] font-medium text-rose-600" role="alert">
              Escolha pelo menos um grupo.
            </p>
          )}
        </fieldset>
      )}

      {access.isDirty && !isSelf && (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={access.reset}
            disabled={access.isSaving}
            className={SECONDARY}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void access.save()}
            disabled={access.isSaving || access.missingGroup}
            className={PRIMARY}
          >
            {access.isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {access.isAdmin ? 'Guardar' : 'Retirar acesso'}
          </button>
        </div>
      )}
    </div>
  );
};
