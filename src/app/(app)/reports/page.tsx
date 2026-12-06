'use client';

import { useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SalesReport } from '@/components/reports/SalesReport';
import { ActivityReport } from '@/components/reports/ActivityReport';

export default function ReportsPage() {
  useEffect(() => {
    document.title = 'Reports | Santiago Taxes CRM';
  }, []);

  return (
    <div className='flex flex-col gap-6'>
      <h1 className='text-2xl font-semibold tracking-tight'>Reports</h1>
      <Tabs defaultValue='sales'>
        <TabsList className='mb-4'>
          <TabsTrigger value='sales' className='cursor-pointer px-4'>
            Sales
          </TabsTrigger>
          <TabsTrigger value='activity' className='cursor-pointer px-4'>
            Activity
          </TabsTrigger>
        </TabsList>
        <TabsContent value='sales'>
          <SalesReport />
        </TabsContent>
        <TabsContent value='activity'>
          <ActivityReport />
        </TabsContent>
      </Tabs>
    </div>
  );
}
