'use client';

import { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  RangePicker,
  rangeFromPreset,
  type RangeValue,
} from '@/components/RangePicker';
import { SalesReport } from '@/components/reports/SalesReport';
import { ActivityReport } from '@/components/reports/ActivityReport';

export default function ReportsPage() {
  // One range for both tabs, so switching tabs compares the same period.
  const [range, setRange] = useState<RangeValue>(() =>
    rangeFromPreset('thisMonth'),
  );

  useEffect(() => {
    document.title = 'Reports | Santiago Taxes CRM';
  }, []);

  return (
    <Tabs defaultValue='sales' className='flex flex-col gap-6'>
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
        <RangePicker value={range} onChange={setRange} />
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
