import 'server-only';
import type { Database } from '@/db/db.types';

type ActivityRow = Database['public']['Tables']['Activities']['Row'];

/**
 * Notes live in Activities with category = 'note' (the Notes table is
 * read-only legacy data). Maps a note history row to the legacy Note contract.
 */
export function mapNote(r: ActivityRow) {
  return {
    id: r.id,
    accountId: r.clientId,
    businessId: r.businessId,
    content: r.body,
    createdAt: r.createdAt,
    createdBy: r.createdBy,
    updatedAt: r.updatedAt,
    updatedBy: r.updatedBy,
  };
}
