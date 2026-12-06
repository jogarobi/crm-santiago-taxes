'use client';

import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TasksList } from '@/components/TasksList';

/** The client's tasks, grouped by due date. New tasks open the page's dialog. */
export function TasksTab({
  accountId,
  onNewTask,
}: {
  accountId: number;
  onNewTask: () => void;
}) {
  return (
    <div className='rounded-xl border bg-white p-6'>
      <div className='mb-6 flex items-center justify-between'>
        <h3 className='text-lg font-semibold'>Tasks</h3>
        <Button className='cursor-pointer bg-purple' onClick={onNewTask}>
          <span>New Task</span>
          <PlusIcon />
        </Button>
      </div>
      <TasksList accountId={accountId} />
    </div>
  );
}
