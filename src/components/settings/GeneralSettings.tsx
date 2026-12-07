'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAppSettings, useUpdateAppSettings } from '@/hooks/use-settings';

function StalledDaysForm({ initial }: { initial: number }) {
  const update = useUpdateAppSettings();
  const [days, setDays] = useState(String(initial));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const dirty = Number(days) !== initial;

  const save = async () => {
    setMessage(null);
    try {
      await update.mutateAsync({ stalledCaseDays: Number(days) });
      setMessage({ ok: true, text: 'Saved.' });
    } catch (e) {
      setMessage({
        ok: false,
        text: e instanceof Error ? e.message : 'Failed to save',
      });
    }
  };

  return (
    <div className='flex flex-col gap-2'>
      <label className='text-sm font-medium' htmlFor='stalledDays'>
        Stalled work
      </label>
      <p className='text-sm text-neutral-600'>
        An open service work item counts as stalled after this many days with
        no stage change and no history entry. It shows on the home screen and is
        flagged on work cards.
      </p>
      <div className='flex items-center gap-2'>
        <Input
          id='stalledDays'
          type='number'
          min={1}
          max={365}
          value={days}
          onChange={(e) => setDays(e.target.value)}
          className='h-9 w-24'
        />
        <span className='text-sm text-neutral-600'>days</span>
        <Button
          className='ml-2 cursor-pointer'
          disabled={!dirty || update.isPending}
          onClick={save}
        >
          {update.isPending && <Loader2 className='animate-spin' />}
          Save
        </Button>
      </div>
      {message && (
        <p
          className={
            message.ok ? 'text-sm text-green-700' : 'text-sm text-red-600'
          }
        >
          {message.text}
        </p>
      )}
    </div>
  );
}

/** App-wide settings. Any signed-in owner or staff member can save. */
export function GeneralSettings() {
  const { data, isLoading } = useAppSettings();

  return (
    <div className='overflow-hidden rounded-lg border bg-white'>
      <div className='border-b p-6'>
        <h2 className='text-xl font-semibold'>General</h2>
      </div>
      <div className='p-6'>
        {isLoading || !data ? (
          <Loader2 className='size-4 animate-spin text-purple' />
        ) : (
          <StalledDaysForm
            key={data.stalledCaseDays}
            initial={data.stalledCaseDays}
          />
        )}
      </div>
    </div>
  );
}
