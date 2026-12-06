import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { Database } from '@/db/db.types';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: Do not run code between createServerClient and getUser().
  // A simple mistake could make it very hard to debug issues with users
  // being randomly logged out.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect unauthenticated users to the login page.
  if (
    !user &&
    !request.nextUrl.pathname.startsWith('/login') &&
    !request.nextUrl.pathname.startsWith('/api')
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // Two-factor login. Signed in with a password only (AAL1): send people who
  // have an authenticator to the code step, and everyone else to set one up.
  // API routes enforce this in getSession() and answer 401 instead.
  const path = request.nextUrl.pathname;
  const mfaExempt =
    path.startsWith('/login') ||
    path.startsWith('/setup-2fa') ||
    path.startsWith('/api');
  if (user && !mfaExempt && process.env.MFA_REQUIRED !== 'false') {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.currentLevel !== 'aal2') {
      const url = request.nextUrl.clone();
      url.search = '';
      if (aal.nextLevel === 'aal2') {
        url.pathname = '/login';
        url.searchParams.set('step', 'code');
      } else {
        url.pathname = '/setup-2fa';
      }
      const redirect = NextResponse.redirect(url);
      // Keep any refreshed auth cookies.
      supabaseResponse.cookies.getAll().forEach((c) => redirect.cookies.set(c));
      return redirect;
    }
  }

  // IMPORTANT: You must return the supabaseResponse object as is to keep
  // the session in sync.
  return supabaseResponse;
}
