'use client';

import { useEffect, useState } from 'react';
import { ArrowDownToLineIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  RangePicker,
  rangeFromPreset,
  type RangeValue,
} from '@/components/RangePicker';
import { SalesReport } from '@/components/reports/SalesReport';
import { ActivityReport } from '@/components/reports/ActivityReport';
import { csvUrl } from '@/hooks/use-payments';
import { useCurrentUser } from '@/hooks/use-current-user';

export default function ReportsPage() {
  // One range for both tabs, so switching tabs compares the same period.
  const [range, setRange] = useState<RangeValue>(() =>
    rangeFromPreset('thisMonth'),
  );

  const [tab, setTab] = useState('sales');
  const { data: me } = useCurrentUser();
  // report:export (owner, admin); the server enforces it too.
  const canExport = me?.role === 'owner' || me?.role === 'admin';

  useEffect(() => {
    document.title = 'Reports | Santiago Taxes CRM';
  }, []);

  return (
    <Tabs value={tab} onValueChange={setTab} className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex items-center gap-4'>
          <h1 className='text-2xl font-semibold tracking-tight'>Reports</h1>
          <TabsList>
            <TabsTrigger value='sales' className='cursor-pointer px-4'>
              Sales
            </TabsTrigger>
            <TabsTrigger value='activity' className='cursor-pointer px-4'>
              Activity
            </TabsTrigger>
          </TabsList>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <RangePicker value={range} onChange={setRange} />
          {tab === 'sales' && canExport && (
            <Button variant='outline' size='sm' asChild>
              <a href={csvUrl.sales(range.from, range.to)}>
                <ArrowDownToLineIcon /> Export CSV
              </a>
            </Button>
          )}
        </div>
      </div>
      <TabsContent value='sales'>
        <SalesReport range={range} />
      </TabsContent>
      <TabsContent value='activity'>
        <ActivityReport range={range} />
      </TabsContent>
    </Tabs>
  );
}
