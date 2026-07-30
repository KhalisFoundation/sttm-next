'use client';

import React, { useState, useEffect } from 'react';
import { ThemeProvider, ToastHost } from '@sikhi-ui/core';

// Lazy load all providers to ensure they only run on client
export function Providers({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [ProvidersComponent, setProvidersComponent] = useState<React.ComponentType<{ children: React.ReactNode }> | null>(null);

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
    </ThemeProvider>
  );
}
