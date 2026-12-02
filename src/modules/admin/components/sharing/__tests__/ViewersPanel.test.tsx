import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompanyViewer } from '../../../lib/sharing';

const mocks = vi.hoisted(() => ({
  viewers: { data: undefined as unknown, isLoading: false, error: null as unknown },
  photos: {} as Record<string, string>,
}));

vi.mock('../../../hooks/useSharing', () => ({
  useCompanyViewers: () => ({ ...mocks.viewers, refetch: vi.fn() }),
}));
vi.mock('../../../hooks/usePersonAvatars', () => ({
  usePersonAvatars: () => (userId: string | null | undefined) =>
    (userId && mocks.photos[userId]) || null,
}));
// O avatar real consulta o diretório (react-query); aqui só interessa a fotografia que recebe.
vi.mock('@/modules/workspace/components/UserAvatar', () => ({
  UserAvatar: ({ name, src }: { name: string; src?: string | null }) =>
    src ? (
      <img data-testid="avatar" alt="" src={src} />
    ) : (
      <span data-testid="avatar">{name[0]}</span>
    ),
}));

import { ViewersPanel } from '../ViewersPanel';

const OWN: CompanyViewer = {
  user_id: 'u1',
  name: 'Joana Pires',
  email: 'joana@acme.pt',
  kind: 'admin_empresa',
  role: 'admin',
};
const PLATFORM: CompanyViewer = {
  user_id: 'u2',
  name: 'Ana Silva',
  email: 'ana@realize.pt',
  kind: 'super_admin',
  role: 'super_admin',
};

const row = (name: string) => {
  const item = screen.getByText(name, { selector: 'p' }).closest('li');
  if (!item) throw new Error(`Sem linha para ${name}`);
  return within(item);
};

describe('ViewersPanel — fotografia', () => {
  beforeEach(() => {
    mocks.photos = {};
    mocks.viewers = { data: [OWN, PLATFORM], isLoading: false, error: null };
  });

  it('mostra a fotografia de quem a tem, na empresa e na equipa da plataforma', () => {
    mocks.photos = {
      u1: 'https://cdn.test/avatars/joana.webp',
      u2: 'https://cdn.test/avatars/ana.webp',
    };
    render(<ViewersPanel company="c1" name="Acme Lda" />);
    expect(row('Joana Pires').getByTestId('avatar')).toHaveAttribute(
      'src',
      'https://cdn.test/avatars/joana.webp'
    );
    expect(row('Ana Silva').getByTestId('avatar')).toHaveAttribute(
      'src',
      'https://cdn.test/avatars/ana.webp'
    );
  });

  it('sem fotografia mostra as iniciais, e a equipa da plataforma continua identificada pela etiqueta', () => {
    mocks.photos = { u1: 'https://cdn.test/avatars/joana.webp' };
    render(<ViewersPanel company="c1" name="Acme Lda" />);
    expect(row('Ana Silva').getByTestId('avatar')).not.toHaveAttribute('src');
    expect(row('Ana Silva').getByText('Equipa da plataforma')).toBeInTheDocument();
  });
});
