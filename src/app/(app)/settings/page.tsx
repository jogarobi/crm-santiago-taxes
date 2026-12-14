'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowRightIcon, Loader2, ShieldCheckIcon } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GeneralSettings } from '@/components/settings/GeneralSettings';
import { SquareCustomers } from '@/components/settings/SquareCustomers';
import { useCurrentUser } from '@/hooks/use-current-user';
import type { Action, PermissionCheck, Resource, Role } from '@/lib/auth-utils';

const ROLES: { id: Role; label: string }[] = [
  { id: 'owner', label: 'Owner' },
  { id: 'staff', label: 'Staff' },
];

const RESOURCE_LABELS: Record<Resource, string> = {
  client: 'Clients',
  business: 'Businesses',
  case: 'Service work',
  login: 'Client portal logins',
  chat: 'Chat',
  task: 'Tasks',
  note: 'Notes',
  appointment: 'Appointments',
  payment: 'Payments',
  service: 'Services & stages',
  staff: 'Staff',
  report: 'Reports',
};

async function fetchMatrix(): Promise<Record<Role, PermissionCheck>> {
  const entries = await Promise.all(
    ROLES.map(async (r) => {
      const res = await fetch(`/api/permissions?role=${r.id}`);
      if (!res.ok) throw new Error('Failed to load permissions');
      const body = await res.json();
      return [r.id, (body.permissions ?? {}) as PermissionCheck] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<Role, PermissionCheck>;
}

/**
 * Permissions are defined in code (DEFAULT_PERMISSIONS in src/lib/auth-utils.ts),
 * so this table is read-only.
 */
function PermissionsTable() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['permissions', 'matrix'],
    queryFn: fetchMatrix,
  });

  return (
    <div className='overflow-hidden rounded-lg border bg-white'>
      <div className='border-b p-6'>
        <h2 className='text-xl font-semibold'>Role permissions</h2>
        <p className='mt-1 text-sm text-neutral-600'>
          What each role can do. These are set in the app&apos;s code; ask your
          developer to change them.
        </p>
      </div>
      {isLoading ? (
        <div className='flex items-center gap-2 p-6 text-sm text-neutral-500'>
          <Loader2 className='size-4 animate-spin' /> Loading permissions...
        </div>
      ) : isError || !data ? (
        <p className='p-6 text-sm text-red-700'>
          Couldn&apos;t load permissions.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='p-4'>Area</TableHead>
              {ROLES.map((r) => (
                <TableHead key={r.id} className='p-4'>
                  {r.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {(Object.keys(RESOURCE_LABELS) as Resource[]).map((resource) => (
              <TableRow key={resource}>
                <TableCell className='p-4 font-medium'>
                  {RESOURCE_LABELS[resource]}
                </TableCell>
                {ROLES.map((r) => {
                  const actions = (data[r.id][resource] ?? []) as Action[];
                  return (
                    <TableCell key={r.id} className='p-4'>
                      {actions.length === 0 ? (
                        <span className='text-sm text-neutral-400'>
                          No access
                        </span>
                      ) : (
                        <div className='flex flex-wrap gap-1'>
                          {actions.map((a) => (
                            <Badge
                              key={a}
                              variant='secondary'
                              className='font-normal'
                            >
                              {a}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { data: me } = useCurrentUser();
  useEffect(() => {
    document.title = 'Settings | Santiago Taxes CRM';
  }, []);

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-2xl font-semibold tracking-tight'>Settings</h1>
        <Link
          href='/settings/security'
          className='flex items-center gap-1.5 text-sm text-purple hover:underline'
        >
          <ShieldCheckIcon className='size-4' /> Security &amp; two-step login
        </Link>
      </div>
      <GeneralSettings />
      {me?.role === 'owner' && <SquareCustomers />}
      <section className='flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-4 sm:p-6'>
        <h2 className='text-lg font-semibold'>Services &amp; stages</h2>
        <Button asChild variant='outline'>
          <Link href='/services'>
            Go to Services <ArrowRightIcon />
          </Link>
        </Button>
      </section>
      <PermissionsTable />
    </div>
  );
}
