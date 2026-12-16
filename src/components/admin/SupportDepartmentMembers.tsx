import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { SUPPORT_TEAM_KEY } from '@/modules/support/hooks/useSupportTeam';

interface Props {
  departmentId: string;
  departmentName: string;
}

interface Person {
  user_id: string;
  name: string;
  company_id: string;
}

const membersKey = (departmentId: string) =>
  ['support', 'department-members', departmentId] as const;
const escapeLike = (value: string) => value.replace(/[\\%_]/g, match => `\\${match}`);

/** Quem pertence a um departamento de suporte: essas pessoas tratam os tickets dele sem serem administradoras. */
const SupportDepartmentMembers = ({ departmentId, departmentName }: Props) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const term = search.trim();

  const companies = useQuery({
    queryKey: ['support', 'department-members', 'companies'],
    queryFn: async () => {
      const { data, error } = await supabase.from('companies').select('id, name');
      if (error) throw error;
      return new Map((data ?? []).map(c => [c.id, c.name]));
    },
    staleTime: 5 * 60_000,
  });

  const members = useQuery({
    queryKey: membersKey(departmentId),
    queryFn: async (): Promise<Person[]> => {
      const { data: rows, error } = await supabase
        .from('support_department_members')
        .select('user_id')
        .eq('support_department_id', departmentId);
      if (error) throw error;
      const ids = (rows ?? []).map(r => r.user_id);
      if (ids.length === 0) return [];
      const { data: people, error: peopleError } = await supabase
        .from('employees')
        .select('user_id, name, company_id')
        .in('user_id', ids);
      if (peopleError) throw peopleError;
      const byUser = new Map<string, Person>();
      for (const p of people ?? []) {
        if (p.user_id && !byUser.has(p.user_id)) {
          byUser.set(p.user_id, { user_id: p.user_id, name: p.name, company_id: p.company_id });
        }
      }
      // Conta sem ficha de colaborador: continua a poder ser removida.
      return ids.map(
        id => byUser.get(id) ?? { user_id: id, name: 'Conta sem ficha', company_id: '' }
      );
    },
  });

  const found = useQuery({
    queryKey: ['support', 'department-members', 'search', term],
    enabled: term.length >= 2,
    queryFn: async (): Promise<Person[]> => {
      const { data, error } = await supabase
        .from('employees')
        .select('user_id, name, company_id')
        .eq('is_active', true)
        .not('user_id', 'is', null)
        .ilike('name', `%${escapeLike(term)}%`)
        .order('name')
        .limit(20);
      if (error) throw error;
      const byUser = new Map<string, Person>();
      for (const p of data ?? []) {
        if (p.user_id && !byUser.has(p.user_id)) {
          byUser.set(p.user_id, { user_id: p.user_id, name: p.name, company_id: p.company_id });
        }
      }
      return [...byUser.values()].slice(0, 8);
    },
  });

  const memberIds = useMemo(
    () => new Set((members.data ?? []).map(m => m.user_id)),
    [members.data]
  );
  const candidates = useMemo(
    () => (found.data ?? []).filter(p => !memberIds.has(p.user_id)),
    [found.data, memberIds]
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: membersKey(departmentId) });
    queryClient.invalidateQueries({ queryKey: SUPPORT_TEAM_KEY });
  };
  const fail = (error: unknown) => {
    // O erro da BD (PostgrestError) traz `code`, nem sempre é uma instância de Error.
    const { code } = (error ?? {}) as { code?: string };
    toast({
      title: 'Erro',
      description:
        code === '23505'
          ? 'Esta pessoa já pertence ao departamento.'
          : code === '42501'
            ? 'Sem permissão para gerir membros.'
            : 'Não foi possível guardar. Tente de novo.',
      variant: 'destructive',
    });
  };

  const add = useMutation({
    mutationFn: async (person: Person) => {
      const { error } = await supabase.from('support_department_members').insert({
        support_department_id: departmentId,
        user_id: person.user_id,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
      return person;
    },
    onSuccess: person => {
      toast({ title: `${person.name} adicionado a ${departmentName}` });
      setSearch('');
      refresh();
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: async (person: Person) => {
      const { error } = await supabase
        .from('support_department_members')
        .delete()
        .eq('support_department_id', departmentId)
        .eq('user_id', person.user_id);
      if (error) throw error;
      return person;
    },
    onSuccess: person => {
      toast({ title: `${person.name} removido de ${departmentName}` });
      refresh();
    },
    onError: fail,
  });

  const companyName = (id: string) => (id ? (companies.data?.get(id) ?? '') : '');

  return (
    <div className="space-y-3 py-1">
      <p className="text-sm text-muted-foreground">
        Quem está aqui responde aos tickets de {departmentName}, mesmo sem ser administrador.
      </p>

      {members.isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="A carregar" />
      ) : members.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os membros. Atualize a página e tente de novo.
        </p>
      ) : (members.data ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">Ainda ninguém. Procure uma pessoa abaixo.</p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label={`Membros de ${departmentName}`}>
          {(members.data ?? []).map(person => (
            <li
              key={person.user_id}
              className="flex items-center gap-1 rounded-md border bg-muted/40 py-1 pl-3 pr-1 text-sm"
            >
              <span className="font-medium">{person.name}</span>
              {companyName(person.company_id) && (
                <span className="text-muted-foreground">· {companyName(person.company_id)}</span>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                aria-label={`Remover ${person.name}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(person)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="max-w-sm space-y-2">
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Procurar colaborador pelo nome"
          aria-label={`Adicionar pessoa a ${departmentName}`}
        />
        {term.length >= 2 && (
          <ul className="divide-y rounded-md border" aria-label="Resultados">
            {found.isFetching && candidates.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">A procurar…</li>
            ) : found.isError ? (
              <li role="alert" className="px-3 py-2 text-sm text-destructive">
                A pesquisa falhou. Tente de novo.
              </li>
            ) : candidates.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">
                Ninguém encontrado (só aparecem colaboradores com conta).
              </li>
            ) : (
              candidates.map(person => (
                <li
                  key={person.user_id}
                  className="flex items-center justify-between gap-2 px-3 py-1.5"
                >
                  <span className="text-sm">
                    {person.name}
                    {companyName(person.company_id) && (
                      <span className="text-muted-foreground">
                        {' '}
                        · {companyName(person.company_id)}
                      </span>
                    )}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={add.isPending}
                    onClick={() => add.mutate(person)}
                    aria-label={`Adicionar ${person.name}`}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Adicionar
                  </Button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  );
};

export default SupportDepartmentMembers;
