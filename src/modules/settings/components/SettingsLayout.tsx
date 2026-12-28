import React, { Suspense, useEffect, useMemo } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useAdminTheme } from '@/components/layout/useAdminTheme';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/modules/workspace/hooks/useMediaQuery';
import { SettingsContext } from '../lib/context';
import { pathForLegacyTab, SETTINGS_ITEMS, visibleItems, type SettingsShell } from '../lib/nav';
import { preloadPage, SETTINGS_PAGES, type SettingsPath } from '../pages/registry';
import { Skeleton } from './primitives';
import { SettingsNav } from './SettingsNav';

interface SettingsLayoutProps {
  shell: SettingsShell;
  base: string;
}

const PageFallback: React.FC = () => (
  <div className="mx-auto max-w-[1216px] px-4 pt-20 md:px-8 lg:px-12">
    <Skeleton />
  </div>
);

/**
 * Definições: menu ao lado e a página à direita. No telemóvel vê-se primeiro o menu e depois a
 * página. Quem não pode abrir uma página da empresa vai para a primeira que pode.
 */
export const SettingsLayout: React.FC<SettingsLayoutProps> = ({ shell, base }) => {
  const { section } = useParams();
  const { search } = useLocation();
  const isWide = useMediaQuery('(min-width: 768px)');
  const { isSuperAdmin, canView, canViewTopic, isLoading } = useAdminPermissions();
  const items = useMemo(
    () =>
      visibleItems(
        isLoading
          ? { isSuperAdmin: false, canView: () => false, canViewTopic: () => false }
          : { isSuperAdmin, canView, canViewTopic },
        shell
      ),
    [isLoading, isSuperAdmin, canView, canViewTopic, shell]
  );
  const context = useMemo(() => ({ shell, base }), [shell, base]);
  const current = items.find(item => item.path === section);
  const known = SETTINGS_ITEMS.find(item => item.path === section);
  useAdminTheme(shell === 'employee' && known?.group === 'company');

  const paths = items.map(item => item.path).join(',');
  useEffect(() => {
    const timer = window.setTimeout(() => paths.split(',').forEach(preloadPage), 600);
    return () => window.clearTimeout(timer);
  }, [paths]);

  const params = new URLSearchParams(search);
  const legacy = section ? null : pathForLegacyTab(params.get('tab'));
  // Enquanto não se sabe o que a pessoa pode ver, uma página da empresa espera (não salta).
  const waiting = isLoading && (section ? known?.group === 'company' : true);
  const target = legacy ?? items[0]?.path;
  if (!waiting && !current && target && (section || legacy || isWide)) {
    params.delete('tab');
    return <Navigate to={{ pathname: `${base}/${target}`, search: params.toString() }} replace />;
  }

  const Page = current ? SETTINGS_PAGES[current.path as SettingsPath] : null;
  return (
    <SettingsContext.Provider value={context}>
      <div
        className={cn(
          'flex bg-white font-jakarta text-rz-ink dark:bg-rz-canvas',
          shell === 'admin' ? '-m-4 min-h-[var(--panel-min-h)] lg:-m-8' : 'h-full'
        )}
      >
        <SettingsNav
          items={items}
          className={cn(
            'bg-rz-canvas px-3 py-4 dark:bg-[hsl(var(--rz-surface))] md:block md:border-r md:border-rz-line',
            shell === 'employee' && 'rz-scroll overflow-y-auto',
            section ? 'hidden' : 'w-full'
          )}
        />
        {(section || isWide) && (
          <div
            key={section}
            className={cn('min-w-0 flex-1', shell === 'employee' && 'rz-scroll overflow-y-auto')}
          >
            {Page ? (
              <Suspense fallback={<PageFallback />}>
                <Page />
              </Suspense>
            ) : (
              <PageFallback />
            )}
          </div>
        )}
      </div>
    </SettingsContext.Provider>
  );
};

export default SettingsLayout;
