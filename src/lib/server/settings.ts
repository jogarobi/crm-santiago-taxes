import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { STALLED_AFTER_DAYS } from '@/lib/cases';
import type { AppSettings } from '@/lib/types/settings';

export const SETTING_DEFAULTS: AppSettings = {
  stalledCaseDays: STALLED_AFTER_DAYS,
};

/** All app settings, with defaults for keys that are not stored. */
export async function getAppSettings(): Promise<AppSettings> {
  const { data, error } = await supabaseAdmin
    .from('AppSettings')
    .select('key, value');
  if (error) throw error;
  const stored = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  return {
    stalledCaseDays:
      typeof stored.stalledCaseDays === 'number'
        ? stored.stalledCaseDays
        : SETTING_DEFAULTS.stalledCaseDays,
  };
}
