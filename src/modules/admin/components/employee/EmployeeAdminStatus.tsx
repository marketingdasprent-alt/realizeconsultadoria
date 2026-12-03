import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Crown, Loader2, ShieldCheck, ShieldOff } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { ROUTES } from '@/lib/constants';
import { sameText } from '@/lib/text';
import { usePositionAdminSummary, usePositions } from '../../hooks/useCatalog';
import { employeeAdminService, superAdminIds } from '../../services/employeeAdminService';

interface EmployeeAdminStatusProps {
  employee: {
    id?: string;
    user_id: string | null;
    admin_user_id?: string | null;
    position?: string | null;
    is_active?: boolean | null;
  };
}

const LINK = `${ROUTES.ADMIN.SETTINGS}?tab=equipa`;

/** Linha de estado com ícone, título e explicação. */
const StatusRow = ({
  tone,
  icon,
  title,
  text,
}: {
  tone: 'ok' | 'off';
  icon: React.ReactNode;
  title: string;
  text: string;
}) => (
  <div
    className={`flex items-start gap-3 rounded-2xl px-3 py-2.5 ${
      tone === 'ok' ? 'bg-emerald-50' : 'bg-rz-canvas'
    }`}
  >
    {icon}
    <div className="min-w-0 flex-1 text-[13.5px]">
      <p className={`font-semibold ${tone === 'ok' ? 'text-emerald-900' : ''}`}>{title}</p>
      <p className={`text-[12.5px] ${tone === 'ok' ? 'text-emerald-800' : 'text-rz-muted'}`}>
        {text}
      </p>
    </div>
  </div>
);

/**
 * Ficha → acesso de administrador, só de leitura (docs/permissoes-por-funcao.md): Super Admin
 * (todas as empresas), ou pela função da ficha. Mostra também um acesso dado à parte da função
 * (antigo «É administrador» ou grupo antigo), que se mantém.
 */
export const EmployeeAdminStatus: React.FC<EmployeeAdminStatusProps> = ({ employee }) => {
  const positions = usePositions();
  const summary = usePositionAdminSummary();
  const legacy = useQuery({
    queryKey: ['admin', 'employee-admin-access', employee.user_id],
    queryFn: () => employeeAdminService.state(employee.user_id!),
    enabled: !!employee.user_id,
  });
  const supers = useQuery({ queryKey: ['admin', 'super-admin-ids'], queryFn: superAdminIds });
  // Funções adicionais da ficha (docs/funcoes-adicionais.md): também dão acesso ao admin.
  const extras = useQuery({
    queryKey: ['admin', 'employee-extra-positions', employee.id],
    queryFn: async () => {
      const untyped = supabase as unknown as SupabaseClient;
      const { data, error } = await untyped
        .from('employee_extra_positions')
        .select('position_id')
        .eq('employee_id', employee.id!);
      if (error) throw error;
      return ((data ?? []) as { position_id: string }[]).map(row => row.position_id);
    },
    enabled: !!employee.id,
  });
  const queries = [positions, summary, legacy, supers, extras];

  if (queries.some(q => q.isLoading)) {
    return <Loader2 className="mx-auto my-6 h-6 w-6 animate-spin text-rz-primary" />;
  }
  if (queries.some(q => q.isError)) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700">
        <span className="flex-1">Não foi possível ver o acesso de administrador.</span>
        <button
          type="button"
          onClick={() => queries.forEach(q => q.isError && void q.refetch())}
          className="font-semibold underline"
        >
          Tentar outra vez
        </button>
      </div>
    );
  }

  const isSuperAdmin = [employee.user_id, employee.admin_user_id].some(
    id => !!id && !!supers.data?.has(id)
  );
  const position = employee.position?.trim()
    ? positions.items.find(item => sameText(item.name, employee.position ?? ''))
    : undefined;
  const positionSummary = position ? summary.data?.get(position.id) : undefined;
  const adminEnabled = !!positionSummary?.adminEnabled;
  const isActive = employee.is_active !== false;
  // Funções (principal e adicionais) com a permissão de admin ligada e permissões.
  const adminFunctions = [
    ...(position ? [position] : []),
    ...positions.items.filter(p => (extras.data ?? []).includes(p.id) && p.id !== position?.id),
  ].filter(p => {
    const sum = summary.data?.get(p.id);
    return !!sum?.adminEnabled && (sum?.permissionCount ?? 0) > 0;
  });
  const byFunction = !!employee.user_id && isActive && adminFunctions.length > 0;
  const onlyCount = adminFunctions[0]
    ? (summary.data?.get(adminFunctions[0].id)?.permissionCount ?? 0)
    : 0;
  const functionNames = adminFunctions.map(p => p.name);
  const functionList =
    functionNames.length > 1
      ? `${functionNames.slice(0, -1).join(', ')} e ${functionNames[functionNames.length - 1]}`
      : (functionNames[0] ?? '');
  // Acesso dado à parte: papel admin ou um grupo que não é o perfil de uma função.
  const functionGroups = new Set([...(summary.data?.values() ?? [])].map(s => s.groupId));
  const legacyAdmin =
    !isSuperAdmin &&
    (!!legacy.data?.isAdmin || !!legacy.data?.groupIds.some(id => !functionGroups.has(id)));

  const footer = (
    <p className="px-1 text-[12.5px] text-rz-muted">
      As permissões de cada função definem-se em{' '}
      <Link to={LINK} className="font-semibold text-rz-primary">
        Configurações → Equipa
      </Link>
      , no botão Permissões da função.
    </p>
  );

  if (isSuperAdmin) {
    return (
      <div className="space-y-2">
        <StatusRow
          tone="ok"
          icon={<Crown className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />}
          title="É Super Admin"
          text="Acesso total a todas as empresas, independentemente da função. Gere-se em Acessos."
        />
      </div>
    );
  }

  if (!employee.user_id) {
    return (
      <p className="rounded-2xl bg-rz-canvas px-3 py-2.5 text-[13px] text-rz-muted">
        Este colaborador ainda não tem conta na app, por isso não entra no admin.
      </p>
    );
  }

  const offText = !isActive
    ? 'A ficha está inativa: não entra no admin pela função.'
    : !employee.position?.trim()
      ? 'A ficha não tem função. Escolha-a acima.'
      : !position
        ? `A função «${employee.position}» não está na lista de Configurações → Equipa.`
        : !adminEnabled
          ? `A função ${position.name} não tem a permissão de admin ligada.`
          : `A função ${position.name} não tem permissões.`;

  return (
    <div className="space-y-2">
      {byFunction ? (
        <StatusRow
          tone="ok"
          icon={<ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />}
          title={`É administrador ${adminFunctions.length > 1 ? 'pelas funções' : 'pela função'} ${functionList}`}
          text={`${
            adminFunctions.length > 1
              ? 'Junta as permissões destas funções'
              : `${onlyCount} ${onlyCount === 1 ? 'permissão' : 'permissões'}`
          }. Passa do Workspace para o admin pelo botão do topo.`}
        />
      ) : (
        <StatusRow
          tone="off"
          icon={<ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-rz-muted" aria-hidden />}
          title="Sem acesso ao admin pela função"
          text={offText}
        />
      )}
      {legacyAdmin && (
        <p className="rounded-2xl bg-amber-50 px-3 py-2.5 text-[12.5px] text-amber-900">
          Também tem acesso ao admin dado à parte, sem ser pela função (pelo antigo «É
          administrador» ou por um grupo antigo). Esse acesso mantém-se e pode ver mais do que a
          função permite.
        </p>
      )}
      {footer}
    </div>
  );
};
