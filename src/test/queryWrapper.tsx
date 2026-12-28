import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/** Cache nova para cada `renderHook`/`render`: um teste nunca lê o que outro deixou. */
export const queryWrapper = (): React.FC<{ children: React.ReactNode }> => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const QueryWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return QueryWrapper;
};
