'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ShieldCheckIcon } from 'lucide-react';
import { TotpEnroll } from '@/components/auth/TotpEnroll';
import { createClient } from '@/lib/supabase/client';

/**
 * Required once per person: signed in with a password but no authenticator
 * yet. The proxy sends them here until they finish.
 */
export default function SetupTwoFactorPage() {
  const router = useRouter();

  return (
    <section className='flex min-h-screen w-screen flex-col items-center justify-center gap-8 px-4 py-10'>
      <Image
        src='/santiago-taxes-square-logo.png'
        alt='Santiago Taxes'
        width={140}
        height={140}
      />
      <div className='flex w-full max-w-md flex-col gap-6 rounded-2xl border bg-white p-8 shadow-xs'>
        <div className='flex flex-col items-center gap-2 text-center'>
          <span className='flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand'>
            <ShieldCheckIcon className='size-5' />
          </span>
          <h1 className='text-xl font-semibold'>Set up two-step login</h1>
          <p className='text-sm text-neutral-600'>
            The CRM holds client SSNs and portal passwords, so every account
            needs a code from your phone in addition to your password. This
            takes about a minute and you only do it once.
          </p>
        </div>
        <TotpEnroll
          onVerified={() => {
            router.replace('/');
            router.refresh();
          }}
        />
        <button
          type='button'
          onClick={async () => {
            await createClient().auth.signOut();
            router.replace('/login');
          }}
          className='cursor-pointer text-center text-xs text-neutral-500 hover:underline'
        >
          Sign out
        </button>
      </div>
    </section>
  );
}
