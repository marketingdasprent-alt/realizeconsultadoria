import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAdminTheme } from '../useAdminTheme';

const themed = () => document.documentElement.classList.contains('rz-admin');

describe('useAdminTheme', () => {
  beforeEach(() => document.documentElement.classList.remove('rz-admin'));

  it('com enabled põe o tema do admin e tira-o ao sair', () => {
    const { unmount } = renderHook(() => useAdminTheme(true));
    expect(themed()).toBe(true);
    unmount();
    expect(themed()).toBe(false);
  });

  it('sem enabled não mexe no tema', () => {
    renderHook(() => useAdminTheme(false));
    expect(themed()).toBe(false);
  });

  it('acompanha a mudança de enabled', () => {
    const { rerender } = renderHook(({ on }) => useAdminTheme(on), {
      initialProps: { on: false },
    });
    expect(themed()).toBe(false);
    rerender({ on: true });
    expect(themed()).toBe(true);
    rerender({ on: false });
    expect(themed()).toBe(false);
  });
});
