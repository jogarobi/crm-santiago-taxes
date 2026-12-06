import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCurrentUser } from '@/hooks/use-current-user';
import type { Action, PermissionCheck, Resource } from '@/lib/auth-utils';

/**
 * The signed-in user's permissions, for hiding actions they can't use. The
 * server still enforces every permission; this only shapes the UI.
 */
export function usePermissions() {
  const { data: me } = useCurrentUser();
  const role = me?.role;
  const { data, isLoading } = useQuery({
    queryKey: ['permissions', 'role', role],
    queryFn: async (): Promise<PermissionCheck> => {
      const res = await fetch(
        `/api/permissions?role=${encodeURIComponent(role!)}`,
      );
      if (!res.ok) throw new Error('Failed to load permissions');
      return (await res.json()).permissions ?? {};
    },
    enabled: !!role,
    staleTime: 10 * 60_000,
  });
  const can = useCallback(
    (resource: Resource, action: Action) =>
      !!data?.[resource]?.includes(action),
    [data],
  );
  return { can, isLoading: isLoading || !role };
}
