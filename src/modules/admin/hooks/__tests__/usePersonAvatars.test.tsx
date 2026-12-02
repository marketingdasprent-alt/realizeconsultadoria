import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  paths: vi.fn(),
  links: vi.fn(),
}));

vi.mock('../../services/profileService', () => ({
  profileService: { getAvatarPaths: mocks.paths, getAdminAccountLinks: mocks.links },
}));
vi.mock('@/modules/workspace/lib/avatars', () => ({
  avatarUrl: (path: string | null | undefined) => (path ? `https://cdn.test/${path}` : null),
}));

import { usePersonAvatars } from '../usePersonAvatars';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

describe('usePersonAvatars', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.paths.mockResolvedValue({
      data: [
        { user_id: 'work-1', avatar_path: 'work-1/a.webp' },
        { user_id: 'work-2', avatar_path: 'work-2/b.webp' },
      ],
      error: null,
    });
    mocks.links.mockResolvedValue({
      data: [{ admin_user_id: 'admin-1', user_id: 'work-1' }],
      error: null,
    });
  });

  it('devolve a fotografia da própria conta', async () => {
    const { result } = renderHook(() => usePersonAvatars(), { wrapper });
    await waitFor(() => expect(result.current('work-2')).toBe('https://cdn.test/work-2/b.webp'));
  });

  it('para a conta de administração usa a fotografia da conta de trabalho da mesma ficha', async () => {
    const { result } = renderHook(() => usePersonAvatars(), { wrapper });
    await waitFor(() => expect(result.current('admin-1')).toBe('https://cdn.test/work-1/a.webp'));
  });

  it('a fotografia da própria conta ganha à da conta de trabalho ligada', async () => {
    mocks.paths.mockResolvedValue({
      data: [
        { user_id: 'admin-1', avatar_path: 'admin-1/propria.webp' },
        { user_id: 'work-1', avatar_path: 'work-1/a.webp' },
      ],
      error: null,
    });
    const { result } = renderHook(() => usePersonAvatars(), { wrapper });
    await waitFor(() =>
      expect(result.current('admin-1')).toBe('https://cdn.test/admin-1/propria.webp')
    );
  });

  it('sem fotografia, sem ligação ou sem id devolve null (as iniciais ficam a cargo do avatar)', async () => {
    const { result } = renderHook(() => usePersonAvatars(), { wrapper });
    await waitFor(() => expect(result.current('work-2')).not.toBeNull());
    expect(result.current('sem-foto')).toBeNull();
    expect(result.current(null)).toBeNull();
    expect(result.current(undefined)).toBeNull();
  });

  it('se a ligação falhar, as contas diretas continuam com fotografia', async () => {
    mocks.links.mockResolvedValue({ data: null, error: new Error('falhou') });
    const { result } = renderHook(() => usePersonAvatars(), { wrapper });
    await waitFor(() => expect(result.current('work-1')).toBe('https://cdn.test/work-1/a.webp'));
    expect(result.current('admin-1')).toBeNull();
  });
});
