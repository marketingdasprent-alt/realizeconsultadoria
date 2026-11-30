import { describe, expect, it } from 'vitest';
import {
  categoryForKind,
  emailDomainFor,
  fullAddress,
  generatePassword,
  kindOfCategory,
  localPart,
  mailboxActionLabel,
  mailboxState,
  matchesCredential,
  type Credential,
} from '../credentials';

const categories = [
  { id: 'c1', name: 'Email Pessoal', icon: 'mail' },
  { id: 'c2', name: 'Email Departamental', icon: 'mail' },
  { id: 'c3', name: 'Sistema/Aplicação', icon: 'monitor' },
  { id: 'c4', name: 'Servidor', icon: 'server' },
];

describe('tipos de acesso', () => {
  it('reads the kind from the category name', () => {
    expect(kindOfCategory('Email Pessoal')).toBe('email_personal');
    expect(kindOfCategory('Email Departamental')).toBe('email_department');
    expect(kindOfCategory('Sistema/Aplicação')).toBe('site');
    expect(kindOfCategory('Servidor')).toBe('other');
    expect(kindOfCategory(null)).toBe('other');
  });

  it('finds the category of each email kind', () => {
    expect(categoryForKind('email_personal', categories)?.id).toBe('c1');
    expect(categoryForKind('email_department', categories)?.id).toBe('c2');
    expect(categoryForKind('site', categories)?.id).toBe('c3');
    expect(categoryForKind('other', categories)).toBeNull();
    expect(
      categoryForKind('other', [...categories, { id: 'c5', name: 'Outro', icon: null }])?.id
    ).toBe('c5');
  });
});

describe('endereços', () => {
  it('adds the company domain unless a full address was typed', () => {
    expect(fullAddress(' Ana.Silva ', 'dasprent.pt')).toBe('ana.silva@dasprent.pt');
    expect(fullAddress('geral@outro.pt', 'dasprent.pt')).toBe('geral@outro.pt');
    expect(fullAddress('geral', null)).toBe('geral');
    expect(localPart('ana@dasprent.pt', 'dasprent.pt')).toBe('ana');
    expect(localPart('ana@gmail.com', 'dasprent.pt')).toBe('ana@gmail.com');
  });

  it('generates passwords without look-alike characters', () => {
    const password = generatePassword(40);
    expect(password).toHaveLength(40);
    expect(password).not.toMatch(/[0O1lI]/);
  });
});

describe('estado da caixa', () => {
  const linked = {
    access_id: 'a',
    account_id: 'm',
    status: 'active',
    last_error: null,
    provider: 'imap',
    members: ['Ana'],
  };
  it('tells linked, broken, pending and unassigned apart', () => {
    expect(mailboxState(linked, 1)).toBe('linked');
    expect(mailboxState({ ...linked, last_error: 'login falhou' }, 1)).toBe('error');
    expect(mailboxState(undefined, 2)).toBe('pending');
    expect(mailboxState(undefined, 0)).toBe('nobody');
  });

  it('shows "nobody" when everyone was removed, even though the mailbox row is still there', () => {
    const empty = { ...linked, members: [] };
    expect(mailboxState(empty, 0)).toBe('nobody');
    // Mesmo com erro antigo: sem pessoas não há nada para reparar.
    expect(mailboxState({ ...empty, last_error: 'login falhou' }, 0)).toBe('nobody');
  });

  it('keeps "linked" while someone still has the mailbox in the Webmail', () => {
    expect(mailboxState(linked, 0)).toBe('linked');
  });

  it('asks to link again when people were added to a mailbox that has no members yet', () => {
    const empty = { ...linked, members: [] };
    expect(mailboxState(empty, 2)).toBe('pending');
    // Ficha do colaborador: uma pessoa com conta e a caixa registada sem membros.
    expect(mailboxState(empty, 1)).toBe('pending');
    expect(mailboxState({ ...empty, last_error: 'login falhou' }, 2)).toBe('error');
  });

  it('reports a broken or inactive mailbox that still has members as an error', () => {
    expect(mailboxState({ ...linked, status: 'disabled' }, 1)).toBe('error');
    expect(mailboxState({ ...linked, last_error: 'login falhou' }, 0)).toBe('error');
  });

  it('labels the action by state: test, repair or link', () => {
    expect(mailboxActionLabel('linked')).toBe('Testar');
    expect(mailboxActionLabel('error')).toBe('Reparar');
    expect(mailboxActionLabel('pending')).toBe('Ligar');
    expect(mailboxActionLabel('nobody')).toBe('Ligar');
  });
});

describe('pesquisa', () => {
  const credential = {
    id: '1',
    title: 'Email Ana',
    username: 'ana@dasprent.pt',
    company_id: 'x',
    companies: { name: 'DASPRENT' },
    employees: { name: 'Ana Sousa' },
  } as Credential;
  it('searches title, address, company and person', () => {
    expect(matchesCredential(credential, { search: 'sousa', companyId: 'all' })).toBe(true);
    expect(matchesCredential(credential, { search: 'dasprent', companyId: 'x' })).toBe(true);
    expect(matchesCredential(credential, { search: '', companyId: 'y' })).toBe(false);
  });
});

describe('emailDomainFor', () => {
  const email = (company_id: string, username: string) =>
    ({
      company_id,
      username,
      access_categories: { name: 'Email Pessoal', icon: null },
    }) as Credential;
  it('uses the company domain (without @) or the most used one', () => {
    const companies = [
      { id: 'a', name: 'A', domain: '@dasprentsul.pt' },
      { id: 'b', name: 'B', domain: null },
    ];
    const credentials = [
      email('b', 'x@dasprent.pt'),
      email('b', 'y@dasprent.pt'),
      email('b', 'z@gmail.com'),
    ];
    expect(emailDomainFor('a', companies, credentials)).toBe('dasprentsul.pt');
    expect(emailDomainFor('b', companies, credentials)).toBe('dasprent.pt');
    expect(emailDomainFor('c', companies, credentials)).toBeNull();
  });
});
