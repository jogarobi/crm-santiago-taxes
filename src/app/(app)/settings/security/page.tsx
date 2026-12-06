'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ArrowLeftIcon, Loader2, ShieldCheckIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/home/ui';
import { TotpEnroll } from '@/components/auth/TotpEnroll';
import { createClient } from '@/lib/supabase/client';

type Factor = { id: string; friendly_name?: string; created_at: string };

/** Your two-step login: status, and replacing the authenticator (new phone). */
export default function SecuritySettingsPage() {
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await createClient().auth.mfa.listFactors();
    setFactors((data?.totp ?? []) as Factor[]);
  }, []);

  useEffect(() => {
    document.title = 'Security | Santiago Taxes CRM';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    load();
  }, [load]);

  return (
    <div className='flex max-w-xl flex-col gap-6'>
      <Link
        href='/settings'
        className='flex items-center gap-1 text-sm text-neutral-500 hover:underline'
      >
        <ArrowLeftIcon className='size-4' /> Settings
      </Link>
      <h1 className='text-2xl font-semibold tracking-tight'>Security</h1>

      <Card className='flex flex-col gap-5 p-6'>
        <div className='flex items-start gap-3'>
          <span className='flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600'>
            <ShieldCheckIcon className='size-5' />
          </span>
          <div>
            <h2 className='font-semibold'>Two-step login is on</h2>
            <p className='text-sm text-neutral-600'>
              You sign in with your password and a code from your authenticator
              app.
            </p>
          </div>
        </div>

        {factors === null ? (
          <Loader2 className='size-4 animate-spin text-neutral-400' />
        ) : (
          <ul className='divide-y rounded-xl border text-sm'>
            {factors.map((f) => (
              <li key={f.id} className='flex justify-between px-4 py-2.5'>
                <span>Authenticator app</span>
                <span className='text-neutral-500'>
                  added {format(new Date(f.created_at), 'MMM d, yyyy')}
                </span>
              </li>
            ))}
          </ul>
        )}

        {message && <p className='text-sm text-emerald-700'>{message}</p>}

        {replacing ? (
          <div className='flex flex-col gap-3 border-t pt-5'>
            <h3 className='font-semibold'>Set up the new phone</h3>
            <TotpEnroll
              onVerified={async (newId) => {
                // The new authenticator works; remove the old one(s).
                const supabase = createClient();
                for (const f of factors ?? []) {
                  if (f.id !== newId)
                    await supabase.auth.mfa.unenroll({ factorId: f.id });
                }
                // Unenrolling can lower the session level; refresh it.
                await supabase.auth.refreshSession();
                setReplacing(false);
                setMessage(
                  'Your new authenticator is set up. The old one no longer works.',
                );
                load();
              }}
            />
            <Button variant='ghost' onClick={() => setReplacing(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            variant='outline'
            className='self-start'
            onClick={() => setReplacing(true)}
          >
            Replace authenticator (new phone)
          </Button>
        )}
      </Card>
      <p className='text-xs text-neutral-500'>
        Lost your phone and can&apos;t sign in? An owner can reset your two-step
        login from the Staff page; you&apos;ll set it up again at your next
        sign-in.
      </p>
    </div>
  );
}
