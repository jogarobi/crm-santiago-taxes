import { Loader2 } from 'lucide-react';

/** Shown right away while a page is loading, so a click never looks ignored. */
export default function Loading() {
  return (
    <div
      role='status'
      aria-label='Loading'
      className='flex items-center justify-center py-24 text-sm text-neutral-500'
    >
      <Loader2 className='mr-2 size-5 animate-spin text-purple' />
      Loading…
    </div>
  );
}
