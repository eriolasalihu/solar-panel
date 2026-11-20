import { MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { ServerWaking } from '@/components/common';
import { cssVariablesResolver, theme } from '@/config';
import 'dayjs/locale/sq';

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });

type AppProvidersProps = {
  children: ReactNode;
};

const AppProviders = ({ children }: AppProvidersProps) => {
  // Created in state so StrictMode's double-render doesn't discard the cache.
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <MantineProvider
        theme={theme}
        cssVariablesResolver={cssVariablesResolver}
        defaultColorScheme='light'
      >
        <DatesProvider settings={{ locale: 'sq', firstDayOfWeek: 1 }}>
          <Notifications />
          <ServerWaking />
          {children}
        </DatesProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
};

export default AppProviders;
