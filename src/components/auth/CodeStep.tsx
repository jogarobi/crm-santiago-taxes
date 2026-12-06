'use client';

import { useEffect, useState } from 'react';
import { Loader2, SmartphoneIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { CodeInput } from '@/components/auth/CodeInput';

/** Second login step: the 6-digit code from the authenticator app. */
export function CodeStep({
  onVerified,
  onCancel,
}: {
  onVerified: () => void;
  onCancel: () => void;
}) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    createClient()
      .auth.mfa.listFactors()
      .then(({ data, error }) => {
        const factor = data?.totp?.[0];
        if (error || !factor)
          setError(
            'No authenticator found for this account. Ask an owner to reset your two-step login.',
          );
        else setFactorId(factor.id);
      });
  }, []);

  const verify = async (value: string = code) => {
    if (!factorId || value.length !== 6) return;
    setVerifying(true);
    setError(null);
    const { error } = await createClient().auth.mfa.challengeAndVerify({
      factorId,
      code: value,
    });
    setVerifying(false);
    if (error) {
      setError('That code didn’t work. Try the newest code from your app.');
      setCode('');
      return;
    }
    onVerified();
  };

  return (
    <div className='flex flex-col gap-5'>
      <div className='flex flex-col items-center gap-2 text-center'>
        <span className='flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand'>
          <SmartphoneIcon className='size-5' />
        </span>
        <h1 className='text-2xl font-semibold text-purple'>Enter your code</h1>
        <p className='text-sm text-neutral-600'>
          Open your authenticator app and type the 6-digit code.
        </p>
      </div>
      <CodeInput
        value={code}
        onChange={setCode}
        onComplete={(c) => verify(c)}
        disabled={verifying || !factorId}
      />
      {error && <p className='text-center text-sm text-red-600'>{error}</p>}
      <Button
        className='w-full'
        onClick={() => verify()}
        disabled={code.length !== 6 || verifying || !factorId}
      >
        {verifying && <Loader2 className='animate-spin' />}
        Verify
      </Button>
      <button
        type='button'
        onClick={onCancel}
        className='cursor-pointer text-center text-xs text-neutral-500 hover:underline'
      >
        Use a different account
      </button>
    </div>
  );
}
