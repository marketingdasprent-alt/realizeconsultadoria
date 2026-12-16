import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePeopleSearch } from '@/modules/support/hooks/useDepartmentMembers';
import type { PersonRow } from '@/modules/support/services/departmentMembersService';
import { EmailPicker } from './EmailPicker';

interface AddMembersProps {
  departmentName: string;
  memberIds: ReadonlySet<string>;
  /** Quem tem este departamento na ficha e ainda não está aqui. */
  suggestions: PersonRow[];
  companyName: (id: string | null) => string;
  isAdding: boolean;
  /** Uma pessoa entra já com o email; várias de uma vez escolhem-no depois, na lista. */
  onAdd: (people: PersonRow[], email?: string) => void;
}

const MAX_RESULTS = 8;

/** Adicionar pessoas: as sugestões da ficha (sem escrever nada) ou a pesquisa por nome. */
export const AddMembers: React.FC<AddMembersProps> = ({
  departmentName,
  memberIds,
  suggestions,
  companyName,
  isAdding,
  onAdd,
}) => {
  const [search, setSearch] = useState('');
  const [choosing, setChoosing] = useState<PersonRow | null>(null);
  const found = usePeopleSearch(search);
  const results = found.people
    .filter(person => !memberIds.has(person.user_id))
    .slice(0, MAX_RESULTS);

  const renderPerson = (person: PersonRow) => {
    const details = [companyName(person.company_id), person.department].filter(Boolean);
    return (
      <li key={person.user_id} className="flex items-center justify-between gap-3 px-3 py-1.5">
        <div className="min-w-0">
          <p className="truncate text-sm">{person.name}</p>
          {details.length > 0 && (
            <p className="truncate text-xs text-muted-foreground">{details.join(' · ')}</p>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={isAdding}
          aria-label={`Adicionar ${person.name}`}
          onClick={() => setChoosing(person)}
        >
          <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
          Adicionar
        </Button>
      </li>
    );
  };

  if (choosing)
    return (
      <EmailPicker
        person={{ userId: choosing.user_id, name: choosing.name }}
        isSaving={isAdding}
        onCancel={() => setChoosing(null)}
        onPick={email => {
          onAdd([choosing], email);
          setChoosing(null);
          setSearch('');
        }}
      />
    );

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Adicionar membro</p>
      <Input
        value={search}
        onChange={event => setSearch(event.target.value)}
        placeholder="Procurar colaborador pelo nome"
        aria-label={`Adicionar pessoa a ${departmentName}`}
      />
      {found.isActive && (
        <ul className="divide-y rounded-md border" aria-label="Resultados">
          {found.isError ? (
            <li role="alert" className="px-3 py-2 text-sm text-destructive">
              A pesquisa falhou. Tente de novo.
            </li>
          ) : results.length > 0 ? (
            results.map(renderPerson)
          ) : (
            <li className="px-3 py-2 text-sm text-muted-foreground">
              {found.isFetching
                ? 'A procurar…'
                : 'Ninguém para adicionar com este nome. Só aparecem colaboradores com conta que ainda não estão aqui.'}
            </li>
          )}
        </ul>
      )}
      {!found.isActive && suggestions.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-sm text-muted-foreground">
              Têm este departamento na ficha, mas ainda não respondem aqui:
            </p>
            {suggestions.length > 1 && (
              <Button
                variant="outline"
                size="sm"
                disabled={isAdding}
                onClick={() => onAdd(suggestions)}
              >
                Adicionar todos ({suggestions.length})
              </Button>
            )}
          </div>
          <ul
            className="max-h-64 divide-y overflow-y-auto rounded-md border"
            aria-label="Sugestões"
          >
            {suggestions.map(renderPerson)}
          </ul>
        </>
      )}
    </div>
  );
};
