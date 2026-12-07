'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { fmtDate } from '@/lib/dates';
import { cn } from '@/lib/utils';
import {
  type SquareMatch,
  type SquareMatchStatus,
  useDecideSquareMatch,
  useRunSquareMatch,
  useSquareMatches,
} from '@/hooks/use-square-matches';

const TABS: { value: SquareMatchStatus; label: string }[] = [
  { value: 'ambiguous', label: 'Needs review' },
  { value: 'linked', label: 'Linked' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'unlinked', label: 'Undone' },
];

function Contact({
  phone,
  email,
}: {
  phone: string | null;
  email: string | null;
}) {
  return (
    <span className='block text-xs text-neutral-500'>
      {[phone, email].filter(Boolean).join(' · ') || 'No phone or email'}
    </span>
  );
}

function MatchRow({ match }: { match: SquareMatch }) {
  const decide = useDecideSquareMatch();
  const busy = decide.isPending;

  return (
    <li className='flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between'>
      <div className='min-w-0'>
        <span className='text-sm font-medium text-neutral-900'>
          {match.squareName || 'Unnamed Square customer'}
        </span>
        <Contact phone={match.squarePhone} email={match.squareEmail} />
        {decide.error && (
          <span className='block text-xs text-red-600'>
            {decide.error.message}
          </span>
        )}
      </div>

      {match.status === 'ambiguous' ? (
        <div className='flex flex-col gap-1.5 sm:items-end'>
          {match.candidates.map((c) => (
            <div key={c.id} className='flex items-center gap-2'>
              <span className='text-right'>
                <Link
                  href={`/clients/${c.id}`}
                  className='text-sm text-neutral-800 hover:text-purple'
                >
                  {c.name}
                </Link>
                <Contact phone={c.phone} email={c.email} />
              </span>
              <Button
                size='sm'
                variant='outline'
                disabled={busy || !!c.squareId}
                title={
                  c.squareId
                    ? 'Already linked to another Square customer'
                    : undefined
                }
                onClick={() =>
                  decide.mutate({
                    id: match.id,
                    action: 'link',
                    clientId: c.id,
                  })
                }
              >
                Link
              </Button>
            </div>
          ))}
          <Button
            size='sm'
            variant='ghost'
            className='text-neutral-500'
            disabled={busy}
            onClick={() => decide.mutate({ id: match.id, action: 'dismiss' })}
          >
            Dismiss
          </Button>
        </div>
      ) : (
        <div className='flex items-center gap-3 text-sm'>
          {match.business && (
            <Link
              href={match.business.path}
              className='text-neutral-800 hover:text-purple'
            >
              {match.business.name}
            </Link>
          )}
          {match.client && (
            <Link
              href={`/clients/${match.client.id}`}
              className='text-neutral-800 hover:text-purple'
            >
              {match.client.name}
            </Link>
          )}
          {match.decidedAt && (
            <span className='text-xs text-neutral-500'>
              {fmtDate(match.decidedAt)}
            </span>
          )}
          {match.status === 'linked' && (
            <Button
              size='sm'
              variant='ghost'
              className='text-neutral-500'
              disabled={busy}
              onClick={() => decide.mutate({ id: match.id, action: 'unlink' })}
            >
              Undo
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Owner tool: link Square customers to CRM clients by phone and email.
 * "Check" previews a run; "Link" applies it. Unique matches link; the rest
 * wait under Needs review. Undone and dismissed rows are never relinked.
 */
export function SquareCustomers() {
  const [tab, setTab] = useState<SquareMatchStatus>('ambiguous');
  const [page, setPage] = useState(0);
  const run = useRunSquareMatch();
  const { data, isLoading, isError } = useSquareMatches(tab, page);
  const preview = run.data && !run.data.applied ? run.data.summary : null;
  const pages = data ? Math.ceil(data.total / 25) : 0;

  return (
    <div className='overflow-hidden rounded-lg border bg-white'>
      <div className='flex flex-col gap-1 border-b p-6'>
        <h2 className='text-xl font-semibold'>Square customers</h2>
        <p className='text-sm text-neutral-500'>
          Link Square customers to clients with the same phone or email. Only
          matches that point to exactly one client are linked; the rest wait for
          review.
        </p>
      </div>

      <div className='flex flex-col gap-4 p-6'>
        <div className='flex flex-wrap items-center gap-3'>
          <Button
            variant='outline'
            disabled={run.isPending}
            onClick={() => run.mutate(false)}
          >
            {run.isPending && run.variables === false && (
              <Loader2 className='animate-spin' />
            )}
            Check matches
          </Button>
          {preview &&
            preview.toLink + preview.toReview + preview.businesses > 0 && (
              <Button disabled={run.isPending} onClick={() => run.mutate(true)}>
                {run.isPending && run.variables === true && (
                  <Loader2 className='animate-spin' />
                )}
                Link {(preview.toLink + preview.businesses).toLocaleString()}
              </Button>
            )}
          {run.isPending && (
            <span className='text-sm text-neutral-500'>
              Reading every Square customer. This takes a minute or two.
            </span>
          )}
        </div>

        {run.error && (
          <p className='text-sm text-red-600'>{run.error.message}</p>
        )}
        {preview && (
          <p className='text-sm text-neutral-700'>
            {preview.squareCustomers.toLocaleString()} Square customers:{' '}
            <strong>{preview.toLink.toLocaleString()}</strong> will link,{' '}
            {preview.toReview.toLocaleString()} need review,{' '}
            {preview.businesses.toLocaleString()} businesses will link by name,{' '}
            {preview.duplicates.toLocaleString()} are older duplicates in Square
            (skipped), {preview.noMatch.toLocaleString()} match no client,{' '}
            {(preview.alreadyLinked + preview.alreadyDecided).toLocaleString()}{' '}
            already handled.
          </p>
        )}
        {run.data?.applied && (
          <p className='text-sm text-green-700'>
            Linked {run.data.linked?.toLocaleString()} clients and attached{' '}
            {run.data.appointmentsLinked?.toLocaleString()} appointments.{' '}
            {run.data.ambiguous?.toLocaleString()} wait for review.
          </p>
        )}

        <Segmented
          label='Match status'
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(0);
          }}
          options={TABS.map((t) => ({
            value: t.value,
            label: data?.counts
              ? `${t.label} (${data.counts[t.value].toLocaleString()})`
              : t.label,
          }))}
        />

        {isError ? (
          <p className='text-sm text-red-600'>Couldn&apos;t load matches.</p>
        ) : isLoading || !data ? (
          <Loader2 className='size-4 animate-spin text-purple' />
        ) : data.matches.length === 0 ? (
          <p className='py-6 text-center text-sm text-neutral-500'>
            Nothing here.
          </p>
        ) : (
          <ul className={cn('divide-y', run.isPending && 'opacity-60')}>
            {data.matches.map((m) => (
              <MatchRow key={m.id} match={m} />
            ))}
          </ul>
        )}

        {pages > 1 && (
          <div className='flex items-center justify-end gap-2 text-sm text-neutral-600'>
            <Button
              size='sm'
              variant='outline'
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            Page {page + 1} of {pages}
            <Button
              size='sm'
              variant='outline'
              disabled={page + 1 >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
