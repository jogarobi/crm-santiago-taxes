import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STALLED_AFTER_DAYS } from '@/lib/cases';
import type { AppSettings } from '@/lib/types/settings';

export const settingsKeys = { all: ['app-settings'] as const };

export function useAppSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: async (): Promise<AppSettings> => {
      const res = await fetch('/api/settings');
      if (!res.ok) throw new Error('Failed to load settings');
      return (await res.json()).settings;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** Stalled-case threshold, falling back to the default while loading. */
export function useStalledCaseDays(): number {
  return useAppSettings().data?.stalledCaseDays ?? STALLED_AFTER_DAYS;
}

export function useUpdateAppSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<AppSettings>) => {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to save settings');
      return body.settings as AppSettings;
    },
    onSuccess: (settings) =>
      queryClient.setQueryData(settingsKeys.all, settings),
  });
}
