'use client';

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DateFilterBar,
  getDateRange,
  type DatePreset,
} from '@/components/DateFilterBar';
import { TasksList } from '@/components/TasksList';

/** The client's tasks with a date filter. New tasks open the page's dialog. */
export function TasksTab({
  accountId,
  onNewTask,
}: {
  accountId: number;
  onNewTask: () => void;
}) {
  const [tasksPreset, setTasksPreset] = useState<DatePreset>('all');
  const [tasksCustomFrom, setTasksCustomFrom] = useState('');
  const [tasksCustomTo, setTasksCustomTo] = useState('');
  const tasksDateRange = getDateRange(
    tasksPreset,
    tasksCustomFrom,
    tasksCustomTo,
  );

  return (
    <div className='bg-white border rounded-xl p-6'>
      <div className='flex items-center justify-between mb-6'>
        <h3 className='text-lg font-semibold'>Tasks</h3>
        <div className='flex items-center gap-2'>
          <DateFilterBar
            preset={tasksPreset}
            setPreset={setTasksPreset}
            customFrom={tasksCustomFrom}
            setCustomFrom={setTasksCustomFrom}
            customTo={tasksCustomTo}
            setCustomTo={setTasksCustomTo}
          />
          <Button className='bg-purple cursor-pointer' onClick={onNewTask}>
            <span>New Task</span>
            <PlusIcon />
          </Button>
        </div>
      </div>

      <TasksList
        accountId={accountId}
        {...(tasksPreset !== 'all' ? tasksDateRange : {})}
      />
    </div>
  );
}
