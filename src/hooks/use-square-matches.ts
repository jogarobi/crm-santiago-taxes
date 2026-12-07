import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { accountKeys } from '@/hooks/use-accounts';
import { appointmentKeys } from '@/hooks/use-appointments';
import { paymentKeys } from '@/hooks/use-payments';

export type SquareMatchStatus =
  | 'linked'
  | 'ambiguous'
  | 'dismissed'
  | 'unlinked';

export type SquareMatchClient = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  squareId: string | null;
};

export type SquareMatch = {
  id: number;
  squareCustomerId: string;
  squareName: string;
  squarePhone: string | null;
  squareEmail: string | null;
  status: SquareMatchStatus;
  matchedOn: 'phone' | 'email' | 'both' | null;
  decidedAt: string | null;
  client: SquareMatchClient | null;
  business: { id: number; name: string; path: string } | null;
  candidates: SquareMatchClient[];
};

export type SquareMatchList = {
  total: number;
  counts: Record<SquareMatchStatus, number>;
  matches: SquareMatch[];
};

export type SquareMatchSummary = {
  squareCustomers: number;
  alreadyLinked: number;
  alreadyDecided: number;
  toLink: number;
  toReview: number;
  duplicates: number;
  businesses: number;
  noMatch: number;
};

export type SquareMatchRun = {
  applied: boolean;
  summary: SquareMatchSummary;
  linked?: number;
  ambiguous?: number;
  appointmentsLinked?: number;
};

export const squareMatchKeys = {
  all: ['square-matches'] as const,
  list: (status: SquareMatchStatus, page: number) =>
    [...squareMatchKeys.all, 'list', status, page] as const,
};

async function json<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'Request failed');
  return data as T;
}

export function useSquareMatches(status: SquareMatchStatus, page: number) {
  return useQuery({
    queryKey: squareMatchKeys.list(status, page),
    queryFn: async () =>
      json<SquareMatchList>(
        await fetch(
          `/api/square-customers/matches?status=${status}&page=${page}&pageSize=25`,
        ),
      ),
    placeholderData: keepPreviousData,
  });
}

/** Runs the match job: a dry run by default, or apply: true to link. */
export function useRunSquareMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (apply: boolean) =>
      json<SquareMatchRun>(
        await fetch('/api/square-customers/match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apply }),
        }),
      ),
    onSuccess: (run) => {
      if (!run.applied) return;
      queryClient.invalidateQueries({ queryKey: squareMatchKeys.all });
      queryClient.invalidateQueries({ queryKey: accountKeys.all });
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}

export type SquareMatchAction =
  | { action: 'link'; clientId: number }
  | { action: 'dismiss' }
  | { action: 'unlink' };

export function useDecideSquareMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: number } & SquareMatchAction) =>
      json<{ success: true }>(
        await fetch(`/api/square-customers/matches/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: squareMatchKeys.all });
      queryClient.invalidateQueries({ queryKey: accountKeys.all });
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    },
  });
}
