'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { CodeInput } from '@/components/auth/CodeInput';

type Enrollment = { factorId: string; qr: string; secret: string };

/**
 * Adds an authenticator app (TOTP) to the signed-in user: shows a QR code and
 * the setup key, then verifies a 6-digit code. Leftover unverified factors
 * from abandoned attempts are removed first.
 */
export function TotpEnroll({
  onVerified,
}: {
  onVerified: (factorId: string) => void;
}) {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // Enroll once, even under React strict mode's double effect.
    if (started.current) return;
    started.current = true;
    (async () => {
      const supabase = createClient();
      const { data: factors } = await supabase.auth.mfa.listFactors();
      for (const f of factors?.all ?? []) {
        if (f.factor_type === 'totp' && f.status === 'unverified') {
          await supabase.auth.mfa.unenroll({ factorId: f.id });
        }
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        // Name shown in the authenticator app. Without it Supabase uses the
        // project's Site URL (e.g. "localhost:3000").
        issuer: 'Santiago Taxes CRM',
        friendlyName: `Authenticator ${new Date().toISOString().slice(0, 16)}`,
      });
      if (error || !data) {
        setError(error?.message ?? 'Could not start setup. Try again.');
        return;
      }
      setEnrollment({
        factorId: data.id,
        qr: data.totp.qr_code,
        secret: data.totp.secret,
      });
    })();
  }, []);

  // onComplete passes the code directly: state may not have updated yet.
  const verify = async (value: string = code) => {
    if (!enrollment || value.length !== 6) return;
    setVerifying(true);
    setError(null);
    const { error } = await createClient().auth.mfa.challengeAndVerify({
      factorId: enrollment.factorId,
      code: value,
    });
    setVerifying(false);
    if (error) {
      setError(
        'That code didn’t work. Check the time on your phone and try the newest code.',
      );
      setCode('');
      return;
    }
    onVerified(enrollment.factorId);
  };

  if (!enrollment) {
    return error ? (
      <p className='text-sm text-red-600'>{error}</p>
    ) : (
      <div className='flex items-center gap-2 text-sm text-neutral-500'>
        <Loader2 className='size-4 animate-spin' /> Preparing your QR code…
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-5'>
      <ol className='flex list-decimal flex-col gap-1 pl-5 text-sm text-neutral-700'>
        <li>
          Open an authenticator app on your phone (Google Authenticator,
          Microsoft Authenticator, 1Password…).
        </li>
        <li>Scan this QR code, or type the setup key.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <div className='flex flex-col items-center gap-3'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Supabase returns an SVG data URL */}
        <img
          src={enrollment.qr}
          alt='QR code for your authenticator app'
          className='size-44 rounded-xl border bg-white p-2'
        />
        <button
          type='button'
          onClick={async () => {
            await navigator.clipboard.writeText(enrollment.secret);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className='flex cursor-pointer items-center gap-2 rounded-md bg-neutral-50 px-3 py-1.5 font-mono text-xs tracking-wider text-neutral-700 hover:bg-neutral-100'
          title='Copy setup key'
        >
          {enrollment.secret}
          {copied ? (
            <CheckIcon className='size-3.5' />
          ) : (
            <CopyIcon className='size-3.5' />
          )}
        </button>
      </div>
      <CodeInput
        value={code}
        onChange={setCode}
        onComplete={(c) => verify(c)}
        disabled={verifying}
      />
      {error && <p className='text-center text-sm text-red-600'>{error}</p>}
      <Button
        onClick={() => verify()}
        disabled={code.length !== 6 || verifying}
        className='w-full'
      >
        {verifying && <Loader2 className='animate-spin' />}
        Turn on two-step login
      </Button>
    </div>
  );
}
