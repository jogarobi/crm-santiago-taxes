import { useCallback, useMemo } from 'react';
import { useServices } from '@/hooks/use-services';
import { serviceColor as fallbackColor } from '@/lib/service-colors';

/**
 * Color for a service, by name (appointments and cases carry the service
 * name) or id. Uses the color set on the Services page; falls back to a stable
 * name-based color while loading or for names not in the catalog.
 */
export function useServiceColor() {
  const { data } = useServices({ limit: 100 });
  const byName = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of data?.services ?? []) {
      if (s.name && s.color) m.set(s.name.trim().toLowerCase(), s.color);
    }
    return m;
  }, [data]);
  const byId = useMemo(
    () =>
      new Map(
        (data?.services ?? [])
          .filter((s) => s.color)
          .map((s) => [s.id, s.color!]),
      ),
    [data],
  );

  return useCallback(
    (service: string | number | null | undefined): string => {
      if (typeof service === 'number')
        return byId.get(service) ?? fallbackColor(null);
      if (!service) return fallbackColor(null);
      return byName.get(service.trim().toLowerCase()) ?? fallbackColor(service);
    },
    [byName, byId],
  );
}
