import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/db/db.types';

/**
 * Server-only Supabase client using the service-role key. Bypasses RLS, so it
 * must never be imported into client components. Authorization for these routes
 * is enforced in application code via requireAuth/requirePermission/withAuth.
 *
 * Also exposes `supabaseAdmin.auth.admin.*` for user management (create/delete).
 */
export const supabaseAdmin = createClient<Database>(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
