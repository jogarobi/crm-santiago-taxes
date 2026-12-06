'use client';

import {
  MutationCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useState } from 'react';
import { historyKeys } from '@/hooks/use-history';
import { accountSummaryKeys } from '@/hooks/use-account-summary';
import { caseKeys } from '@/hooks/use-cases';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    const client: QueryClient = new QueryClient({
      // Most mutations (tasks, notes, contacts, logins, touchpoints) write a
      // history entry on the server and can change a client's summary header,
      // so refresh both after any of them.
      mutationCache: new MutationCache({
        onSuccess: () => {
          client.invalidateQueries({ queryKey: historyKeys.all });
          client.invalidateQueries({ queryKey: accountSummaryKeys.all });
          // Case cards show open-task counts, which task mutations change.
          client.invalidateQueries({ queryKey: caseKeys.all });
        },
      }),
      defaultOptions: {
        queries: {
          staleTime: 5 * 60 * 1000,
          gcTime: 10 * 60 * 1000,
          refetchOnWindowFocus: false,
          refetchOnMount: false,
          refetchOnReconnect: false,
          retry: 1,
        },
      },
    });
    return client;
  });

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
