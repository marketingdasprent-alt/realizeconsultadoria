import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  /** Só para quem chega pela ficha: o departamento da ficha. Ausente = adicionada à mão. */
  viaDepartment?: string;
}

const membersKey = (departmentId: string) =>
  ['support', 'department-members', departmentId] as const;
// Um DELETE que a RLS filtra não dá erro: dá zero linhas. Não pode passar por sucesso.
const NOTHING_CHANGED = 'NOTHING_CHANGED';
const escapeLike = (value: string) => value.replace(/[\\%_]/g, match => `\\${match}`);

/** Quem pertence a um departamento de suporte: essas pessoas tratam os tickets dele sem serem administradoras. */
const SupportDepartmentMembers = ({ departmentId, departmentName }: Props) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [pickedDepartment, setPickedDepartment] = useState('');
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

  // Departamentos da ficha do colaborador ligados a este departamento de suporte.
  const links = useQuery({
    queryKey: [...membersKey(departmentId), 'links'],
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('support_department_teams')
        .select('department')
        .eq('support_department_id', departmentId);
      if (error) throw error;
      return (data ?? []).map(r => r.department).sort((a, b) => a.localeCompare(b, 'pt'));
    },
  });
  const linked = useMemo(() => links.data ?? [], [links.data]);

  // Quem responde só por ter essa ficha: também trata tickets aqui, por isso tem de aparecer.
  const viaFicha = useQuery({
    queryKey: [...membersKey(departmentId), 'ficha', linked],
    enabled: linked.length > 0,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Person[]> => {
      const { data, error } = await supabase
        .from('employees')
        .select('user_id, name, company_id, department')
        .eq('is_active', true)
        .not('user_id', 'is', null)
        .in('department', linked)
        .order('name');
      if (error) throw error;
      const byUser = new Map<string, Person>();
      for (const p of data ?? []) {
        if (p.user_id && !byUser.has(p.user_id)) {
          byUser.set(p.user_id, {
            user_id: p.user_id,
            name: p.name,
            company_id: p.company_id,
            viaDepartment: p.department ?? '',
          });
        }
      }
      return [...byUser.values()];
    },
  });

  // Departamentos que existem nas fichas, para ligar sem escrever o nome à mão.
  const fichaDepartments = useQuery({
    queryKey: ['support', 'department-members', 'ficha-departments'],
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('employees')
        .select('department')
        .eq('is_active', true)
        .not('department', 'is', null);
      if (error) throw error;
      const names = new Set<string>();
      for (const row of data ?? []) {
        // O nome fica como está na ficha: a BD liga por igualdade exata.
        if (row.department && row.department.trim()) names.add(row.department);
      }
      return [...names].sort((a, b) => a.localeCompare(b, 'pt'));
    },
    staleTime: 5 * 60_000,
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
  // Quem responde: os adicionados à mão e, sem repetir, quem vem pela ficha.
  const everyone = useMemo(() => {
    const manual = members.data ?? [];
    const manualIds = new Set(manual.map(m => m.user_id));
    return [...manual, ...(viaFicha.data ?? []).filter(p => !manualIds.has(p.user_id))];
  }, [members.data, viaFicha.data]);
  const linkable = useMemo(
    () => (fichaDepartments.data ?? []).filter(d => !linked.includes(d)),
    [fichaDepartments.data, linked]
  );
  const candidates = useMemo(
    () => (found.data ?? []).filter(p => !memberIds.has(p.user_id)),
    [found.data, memberIds]
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: membersKey(departmentId) });
    queryClient.invalidateQueries({ queryKey: SUPPORT_TEAM_KEY });
  };
  const failFor = (subject: 'pessoa' | 'departamento da ficha') => (error: unknown) => {
    // O erro da BD (PostgrestError) traz `code`, nem sempre é uma instância de Error.
    const { code } = (error ?? {}) as { code?: string };
    toast({
      title: 'Erro',
      description:
        code === '23505'
          ? subject === 'pessoa'
            ? 'Esta pessoa já pertence ao departamento.'
            : 'Este departamento da ficha já está ligado.'
          : code === NOTHING_CHANGED
            ? 'Nada foi alterado: já tinha sido removido ou não tem permissão.'
            : code === '42501'
              ? 'Sem permissão para gerir membros.'
              : 'Não foi possível guardar. Tente de novo.',
      variant: 'destructive',
    });
  };

  const fail = failFor('pessoa');
  const failLink = failFor('departamento da ficha');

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
      const { data, error } = await supabase
        .from('support_department_members')
        .delete()
        .eq('support_department_id', departmentId)
        .eq('user_id', person.user_id)
        .select('user_id');
      if (error) throw error;
      if (!data?.length) throw { code: NOTHING_CHANGED };
      return person;
    },
    onSuccess: person => {
      toast({ title: `${person.name} removido de ${departmentName}` });
      refresh();
    },
    onError: fail,
  });

  const link = useMutation({
    mutationFn: async (department: string) => {
      const { error } = await supabase
        .from('support_department_teams')
        .insert({ support_department_id: departmentId, department });
      if (error) throw error;
      return department;
    },
    onSuccess: department => {
      toast({ title: `Departamento «${department}» ligado a ${departmentName}` });
      setPickedDepartment('');
      refresh();
    },
    onError: failLink,
  });
  const unlink = useMutation({
    mutationFn: async (department: string) => {
      const { data, error } = await supabase
        .from('support_department_teams')
        .delete()
        .eq('support_department_id', departmentId)
        .eq('department', department)
        .select('department');
      if (error) throw error;
      if (!data?.length) throw { code: NOTHING_CHANGED };
      return department;
    },
    onSuccess: department => {
      toast({ title: `Departamento «${department}» desligado de ${departmentName}` });
      refresh();
    },
    onError: failLink,
  });

  const companyName = (id: string) => (id ? (companies.data?.get(id) ?? '') : '');

  return (
    <div className="space-y-3 py-1">
      <p className="text-sm text-muted-foreground">
        Quem está aqui responde aos tickets de {departmentName}, mesmo sem ser administrador.
      </p>

      {members.isLoading || links.isLoading || viaFicha.isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="A carregar" />
      ) : members.isError || links.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar os membros. Atualize a página e tente de novo.
        </p>
      ) : (
        <>
          {viaFicha.isError && (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível carregar quem vem pela ficha. Os membros adicionados à mão aparecem
              abaixo.
            </p>
          )}
          {everyone.length === 0 ? (
            !viaFicha.isError && (
              <p className="text-sm text-muted-foreground">
                {linked.length > 0
                  ? `Ainda ninguém: ${linked.length === 1 ? 'o departamento da ficha' : 'os departamentos da ficha'} ${linked.map(d => `«${d}»`).join(', ')} não ${linked.length === 1 ? 'tem' : 'têm'} colaboradores ativos com conta. Procure uma pessoa abaixo ou ligue outro departamento da ficha.`
                  : 'Ainda ninguém. Procure uma pessoa abaixo.'}
              </p>
            )
          ) : (
            <ul className="flex flex-wrap gap-2" aria-label={`Membros de ${departmentName}`}>
              {everyone.map(person => (
                <li
                  key={person.user_id}
                  className="flex items-center gap-1 rounded-md border bg-muted/40 py-1 pl-3 pr-1 text-sm"
                >
                  <span className="font-medium">{person.name}</span>
                  {companyName(person.company_id) && (
                    <span className="text-muted-foreground">
                      · {companyName(person.company_id)}
                    </span>
                  )}
                  {person.viaDepartment !== undefined ? (
                    <span className="pr-2 text-xs text-foreground/70">
                      pela ficha{person.viaDepartment ? `: ${person.viaDepartment}` : ''}
                    </span>
                  ) : (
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
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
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

      <div className="max-w-sm space-y-2 border-t pt-3">
        <p className="text-sm text-muted-foreground">
          Departamento da ficha: quem tem a ficha de colaborador neste departamento responde aqui
          automaticamente, desde que seja da mesma empresa do ticket.
        </p>
        {linked.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Departamentos da ficha ligados">
            {linked.map(department => (
              <li
                key={department}
                className="flex items-center gap-1 rounded-md border bg-muted/40 py-1 pl-3 pr-1 text-sm"
              >
                <span className="font-medium">{department}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label={`Desligar ${department}`}
                  disabled={unlink.isPending}
                  onClick={() => unlink.mutate(department)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {fichaDepartments.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os departamentos das fichas.
          </p>
        ) : fichaDepartments.isLoading ? null : linkable.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Não há mais departamentos nas fichas para ligar.
          </p>
        ) : (
          <div className="flex items-center gap-2">
            <select
              value={pickedDepartment}
              onChange={e => setPickedDepartment(e.target.value)}
              aria-label={`Ligar departamento da ficha a ${departmentName}`}
              className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Escolher departamento da ficha</option>
              {linkable.map(d => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              size="sm"
              disabled={!linkable.includes(pickedDepartment) || link.isPending}
              onClick={() => link.mutate(pickedDepartment)}
            >
              Ligar
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SupportDepartmentMembers;
