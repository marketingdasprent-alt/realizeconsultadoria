import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { memberEmailsService, type EmailOption } from '../services/memberEmailsService';

const ROOT = ['support', 'member-emails'] as const;
export const memberEmailsKey = (departmentId: string) => [...ROOT, departmentId] as const;
const MAX_OPTIONS = 8;

/** Email de notificação de cada pessoa do departamento (por conta). */
export const useMemberEmails = (departmentId: string) =>
  useQuery({
    queryKey: memberEmailsKey(departmentId),
    queryFn: () => memberEmailsService.list(departmentId),
  });

const searchable = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Sem pesquisa: os emails da própria pessoa. Com pesquisa: por endereço ou nome, os dela primeiro. */
const matchEmails = (options: EmailOption[], userId: string, search: string): EmailOption[] => {
  const term = searchable(search.trim());
  const isOwn = (option: EmailOption) => option.userIds.includes(userId);
  return options
    .filter(option =>
      term ? searchable(`${option.email} ${option.owner ?? ''}`).includes(term) : isOwn(option)
    )
    .sort((a, b) => Number(isOwn(b)) - Number(isOwn(a)))
    .slice(0, MAX_OPTIONS);
};

/** Emails do sistema para escolher o de notificação de uma pessoa. */
export const useEmailOptions = (userId: string, search: string) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: [...ROOT, 'options'],
    queryFn: memberEmailsService.options,
    staleTime: 5 * 60_000,
  });
  const options = useMemo(() => matchEmails(data ?? [], userId, search), [data, userId, search]);
  return { options, isLoading, isError };
};
