'use client';

import React, { Suspense, useState, useEffect } from 'react';
import { ThemeProvider, ToastHost } from '@khalisfoundation/sikhi-ui';

import { PothiSyncManager } from '@/components/PothiSyncManager';
import { useOfflinePages } from '@/hooks/use-offline-pages';
import { SaveVisitedPages } from '@/components/SaveVisitedPages';

// Lazy load all providers to ensure they only run on client
export function Providers({ children }: { children: React.ReactNode }) {
  // Pages already read keep working without internet (public/sw.js).
  useOfflinePages();
  const [mounted, setMounted] = useState(false);
  const [ProvidersComponent, setProvidersComponent] = useState<React.ComponentType<{ children: React.ReactNode }> | null>(null);

  // Note: we intentionally do NOT set the "new design" preference just because
  // the user landed here. Opting in is an explicit action — clicking the
  // new-design link on the old site (which sets the cookie there). Otherwise a
  // user who chose "Go back to previous design" (which clears the cookie) would
  // be silently re-opted-in on their next visit to the new site, and could
  // never use both sites freely by URL. See @/util/design-preference and #151.

  useEffect(() => {
    // Dynamically import providers only on client
    Promise.all([
      import('react-redux'),
      import('react-query'),
      import('react-cookie'),
      import('@/features/store'),
      import('redux-persist/integration/react'),
    ]).then(([{ Provider }, { QueryClient, QueryClientProvider }, { CookiesProvider }, storeModule, { PersistGate }]) => {
      const store = storeModule.default;
      const { persistor } = storeModule;
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
          },
        },
      });

      // Create a component that wraps all providers
      const AllProviders = ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <CookiesProvider>
            <Provider store={store}>
              <PersistGate loading={null} persistor={persistor}>
                <PothiSyncManager />
                {children}
              </PersistGate>
            </Provider>
          </CookiesProvider>
        </QueryClientProvider>
      );

      setProvidersComponent(() => AllProviders);
      setMounted(true);
    });
  }, []);

  // ThemeProvider wraps everything including loading state so CSS variables are injected early
  return (
    <ThemeProvider defaultTheme="system">
      {(!mounted || !ProvidersComponent) ? null : (
        <ProvidersComponent>{children}</ProvidersComponent>
      )}
      <ToastHost />
      <Suspense fallback={null}>
        <SaveVisitedPages />
      </Suspense>
    </ThemeProvider>
  );
}
