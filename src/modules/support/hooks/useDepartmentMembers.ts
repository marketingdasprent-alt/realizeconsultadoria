import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { isSameDepartment } from '../lib/departmentNames';
import {
  departmentMembersService as service,
  NOTHING_CHANGED,
  ROSTER_INCOMPLETE,
  type PersonRow,
} from '../services/departmentMembersService';
import { memberEmailsService } from '../services/memberEmailsService';
import { memberEmailsKey } from './useMemberEmails';
import { DESK_ROOT_KEY } from './useSupportDesk';
import { SUPPORT_TEAM_KEY } from './useSupportTeam';

const ROOT = ['support', 'department-members'] as const;
const rosterKey = (departmentId: string) => [...ROOT, 'roster', departmentId] as const;
const FIVE_MINUTES = 5 * 60_000;

const EMAIL_NOT_SAVED = 'EMAIL_NOT_SAVED';

const ERROR_TEXT: Record<string, string> = {
  [EMAIL_NOT_SAVED]: 'A pessoa foi adicionada, mas o email não ficou guardado. Escolha-o na lista.',
  '23505': 'Este departamento da ficha já está ligado.',
  '42501': 'Sem permissão para gerir membros.',
  [NOTHING_CHANGED]: 'Nada foi alterado: já tinha sido removido ou não tem permissão.',
  [ROSTER_INCOMPLETE]:
    'Há demasiadas pessoas com esse departamento na ficha para tirar só uma. Desligue a entrada automática e adicione as pessoas que quer.',
};

/** Membros de um departamento de suporte: a lista, as sugestões e as ações de adicionar e remover. */
export const useDepartmentMembers = (departmentId: string, departmentName: string) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const me = user?.id ?? null;

  const roster = useQuery({
    queryKey: rosterKey(departmentId),
    queryFn: () => service.roster(departmentId),
  });
  const companies = useQuery({
    queryKey: [...ROOT, 'companies'],
    queryFn: service.companyNames,
    staleTime: FIVE_MINUTES,
  });
  const fichaDepartments = useQuery({
    queryKey: [...ROOT, 'ficha-departments'],
    queryFn: service.fichaDepartments,
    staleTime: FIVE_MINUTES,
  });

  // Fichas com um departamento deste nome, ainda não ligado: é quem provavelmente falta aqui.
  const sameName = useMemo(
    () =>
      (fichaDepartments.data ?? []).filter(
        name => isSameDepartment(name, departmentName) && !roster.data?.links.includes(name)
      ),
    [fichaDepartments.data, departmentName, roster.data]
  );
  const sameNamePeople = useQuery({
    queryKey: [...ROOT, 'people-of', sameName],
    queryFn: () => service.peopleOfFichaDepartments(sameName),
    enabled: sameName.length > 0,
  });
  const memberIds = useMemo(
    () => new Set((roster.data?.members ?? []).map(member => member.user_id)),
    [roster.data]
  );
  const suggestions = useMemo(
    () => (sameNamePeople.data ?? []).filter(person => !memberIds.has(person.user_id)),
    [sameNamePeople.data, memberIds]
  );

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: rosterKey(departmentId) });
    void queryClient.invalidateQueries({ queryKey: memberEmailsKey(departmentId) });
    void queryClient.invalidateQueries({ queryKey: SUPPORT_TEAM_KEY });
    // Quem se adicionou (ou tirou) a si vê logo os tickets do departamento.
    void queryClient.invalidateQueries({ queryKey: DESK_ROOT_KEY });
  };
  const onError = (error: unknown) => {
    // O erro da BD (PostgrestError) traz `code`, nem sempre é uma instância de Error.
    const { code } = (error ?? {}) as { code?: string };
    toast({
      title: 'Erro',
      description: ERROR_TEXT[code ?? ''] ?? 'Não foi possível guardar. Tente de novo.',
      variant: 'destructive',
    });
    // Uma ação em vários passos pode ter ficado a meio: mostra o que a BD tem agora.
    refresh();
  };
  const done = (title: string) => {
    toast({ title });
    refresh();
  };

  const add = useMutation({
    mutationFn: async ({ people, email }: { people: PersonRow[]; email?: string }) => {
      const ids = people.map(person => person.user_id);
      await service.addPeople(departmentId, ids, me);
      if (!email) return;
      try {
        await memberEmailsService.save(departmentId, ids[0], email, me);
      } catch {
        throw { code: EMAIL_NOT_SAVED };
      }
    },
    onSuccess: (_data, { people }) =>
      done(
        people.length === 1
          ? `${people[0].name} adicionado a ${departmentName}`
          : `${people.length} pessoas adicionadas a ${departmentName}`
      ),
    onError,
  });
  const saveEmail = useMutation({
    mutationFn: ({ userId, email }: { userId: string; name: string; email: string }) =>
      memberEmailsService.save(departmentId, userId, email, me),
    onSuccess: (_data, { name, email }) => done(`Avisos de ${name} passam a ir para ${email}`),
    onError,
  });
  const remove = useMutation({
    mutationFn: async ({ userId }: { userId: string; name: string }) => {
      await service.removePerson(departmentId, userId, me);
      // A pessoa já saiu e a BD não usa emails de quem não é da equipa: falhar aqui não é erro dela.
      await memberEmailsService
        .clear(departmentId, userId)
        .catch((error: unknown) => console.error('Email de notificação por apagar:', error));
    },
    onSuccess: (_data, person) => done(`${person.name} removido de ${departmentName}`),
    onError,
  });
  const link = useMutation({
    mutationFn: (department: string) => service.link(departmentId, department),
    onSuccess: (_data, department) =>
      done(`Departamento «${department}» ligado a ${departmentName}`),
    onError,
  });
  const unlink = useMutation({
    mutationFn: (department: string) => service.unlink(departmentId, [department]),
    onSuccess: (_data, department) =>
      done(`Departamento «${department}» desligado de ${departmentName}`),
    onError,
  });

  return {
    roster,
    memberIds,
    suggestions,
    fichaDepartments,
    companyName: (id: string | null) => (id ? (companies.data?.get(id) ?? '') : ''),
    add,
    saveEmail,
    remove,
    link,
    unlink,
  };
};

/** Pesquisa de colaboradores com conta, a partir de 2 letras. */
export const usePeopleSearch = (search: string) => {
  const term = search.trim();
  const isActive = term.length >= 2;
  const { data, isFetching, isError } = useQuery({
    queryKey: [...ROOT, 'search', term],
    queryFn: () => service.searchPeople(term),
    enabled: isActive,
  });
  return { people: data ?? [], isFetching, isError, isActive };
};
