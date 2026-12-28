import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { ROUTES } from '@/lib/constants';
import { matchesText, sameText } from '@/lib/text';
import { usePersonAvatars } from '@/modules/admin/hooks/usePersonAvatars';
import { SearchField, SettingsButton } from '../components/controls';
import { ConfirmDialog } from '../components/dialogs';
import { PersonRow } from '../components/people/PersonRow';
import { Empty, LoadError, SettingsPage, Skeleton } from '../components/primitives';
import { usePositionScopes } from '../hooks/useFunctionAccess';
import {
  useChangeFunction,
  useExtraHolders,
  usePeople,
  useSuperAdminIds,
  type FunctionChange,
  type SettingsPerson,
} from '../hooks/usePeople';
import { useTeamCatalog } from '../hooks/useTeamCatalog';
import { SCOPE_TEXT, type AdminScope } from '../lib/functionAccess';
import { SELECT } from '../lib/styles';

const PAGE = 50;
const NO_FUNCTION = '-';

/** Definições → Pessoas: a função de cada um e o que essa função deixa ver. */
const PeoplePage: React.FC = () => {
  const navigate = useNavigate();
  const { isSuperAdmin, canExecuteTopic } = useAdminPermissions();
  const { people, everyone, isLoading, isError, refetch, canSee } = usePeople();
  const team = useTeamCatalog();
  const photoOf = usePersonAvatars();
  const scopes = usePositionScopes(isSuperAdmin);
  const supers = useSuperAdminIds(isSuperAdmin);
  const change = useChangeFunction();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [asking, setAsking] = useState<{ change: FunctionChange; text: string } | null>(null);

  const wanted = params.get('funcao') ?? '';
  const canEdit = canExecuteTopic('employees', 'edit');
  const wantedId = team.positions.find(p => sameText(p.name, wanted))?.id ?? null;
  const extras = useExtraHolders(wantedId);
  const shown = useMemo(() => {
    // Numa função entram todas as fichas que a têm, também as inativas e como função adicional.
    const extraIds = new Set(extras.data);
    const list = !wanted
      ? people
      : wanted === NO_FUNCTION
        ? people.filter(p => !p.position)
        : everyone.filter(p => sameText(p.position, wanted) || extraIds.has(p.id));
    return list.filter(p => matchesText(search, p.name, p.companies?.name, p.department));
  }, [people, everyone, extras.data, wanted, search]);
  const noteOf = (person: SettingsPerson) =>
    [
      wantedId && !sameText(person.position, wanted) && `${wanted} é função adicional`,
      !person.is_active && 'Ficha inativa',
    ]
      .filter(Boolean)
      .join(', ') || null;

  const scopeOfFunction = (name: string | null): AdminScope | null => {
    const position = team.positions.find(p => sameText(p.name, name));
    if (!position || !team.isAdminPosition(position.id)) return null;
    return scopes.scopes.get(position.id) ?? null;
  };
  const isKnown = isSuperAdmin && team.isSummaryReady && scopes.isSuccess && supers.isSuccess;
  const scopeOf = (person: SettingsPerson): AdminScope | null | undefined => {
    if (!isKnown) return undefined;
    if (person.user_id && supers.data?.has(person.user_id)) return 'all';
    return scopeOfFunction(person.position);
  };

  const requestChange = (person: SettingsPerson, positionName: string) => {
    const position = team.positions.find(p => p.name === positionName);
    const department = team.departments.find(d => d.id === position?.departmentId)?.name;
    const next: FunctionChange = {
      employeeId: person.id,
      name: person.name,
      position: positionName,
      department,
    };
    const before = scopeOfFunction(person.position);
    const after = scopeOfFunction(positionName);
    // Pergunta sempre: com o teclado, as setas mudam a opção sem querer.
    const access = !isKnown
      ? 'O que esta pessoa pode ver e fazer passa a ser o da nova função.'
      : after
        ? `Passa a administrar, com acesso a: ${SCOPE_TEXT[after].label.toLowerCase()}.`
        : before
          ? 'Deixa de administrar e passa a ver só os próprios dados.'
          : 'Continua a ver só os próprios dados.';
    setAsking({ change: next, text: access });
  };

  const hasScope = isKnown;
  return (
    <SettingsPage
      title="Pessoas"
      action={
        canExecuteTopic('employees', 'create') && (
          <SettingsButton
            tone="primary"
            icon={UserPlus}
            onClick={() => navigate(ROUTES.ADMIN.EMPLOYEE_NEW)}
          >
            Adicionar pessoa
          </SettingsButton>
        )
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchField
          value={search}
          onChange={value => {
            setSearch(value);
            setLimit(PAGE);
          }}
          label="Procurar pessoa"
          placeholder="Nome"
          className="w-full sm:w-64"
        />
        <select
          aria-label="Filtrar por função"
          value={wanted}
          onChange={event => {
            const value = event.target.value;
            setParams(value ? { funcao: value } : {}, { replace: true });
            setLimit(PAGE);
          }}
          className={`${SELECT} w-full sm:w-56`}
        >
          <option value="">Todas as funções</option>
          {team.positions.map(p => (
            <option key={p.id} value={p.name}>
              {p.name}
            </option>
          ))}
          <option value={NO_FUNCTION}>Sem função</option>
        </select>
      </div>
      <CompanyScopeNotice />

      {!canSee ? (
        <Empty>A sua função não permite ver as fichas das pessoas.</Empty>
      ) : isError ? (
        <LoadError what="as pessoas" onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton rows={9} />
      ) : shown.length === 0 ? (
        <Empty>Ninguém corresponde à procura.</Empty>
      ) : (
        <>
          <table className="w-full table-fixed border-collapse text-left max-md:block">
            <thead className="max-md:sr-only">
              <tr className="border-b border-rz-line text-[13px] text-rz-muted [&>th]:py-2 [&>th]:pr-3 [&>th]:font-normal">
                <th scope="col" className="w-[30%]">
                  Nome
                </th>
                <th scope="col">Departamento</th>
                <th scope="col" className="w-[28%]">
                  Função
                </th>
                {hasScope && <th scope="col">Pode ver</th>}
              </tr>
            </thead>
            <tbody className="max-md:block">
              {shown.slice(0, limit).map(person => (
                <PersonRow
                  key={person.id}
                  person={person}
                  note={noteOf(person)}
                  photo={photoOf(person.user_id)}
                  positions={team.positions}
                  scope={scopeOf(person)}
                  canEdit={canEdit}
                  isSaving={change.isPending && change.variables?.employeeId === person.id}
                  onChangeFunction={position => requestChange(person, position)}
                />
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center gap-3 py-4 text-rz-muted">
            <span aria-live="polite">
              {shown.length === 1 ? '1 pessoa' : `${shown.length} pessoas`}
            </span>
            {shown.length > limit && (
              <SettingsButton onClick={() => setLimit(value => value + PAGE)}>
                Mostrar mais
              </SettingsButton>
            )}
          </div>
        </>
      )}

      {asking && (
        <ConfirmDialog
          title={`Mudar ${asking.change.name} para ${asking.change.position}?`}
          description={asking.text}
          confirmLabel="Mudar função"
          isPending={change.isPending}
          onClose={() => setAsking(null)}
          onConfirm={() => change.mutate(asking.change, { onSettled: () => setAsking(null) })}
        />
      )}
    </SettingsPage>
  );
};

export default PeoplePage;
