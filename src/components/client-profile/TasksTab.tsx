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
    <TasksList
      accountId={accountId}
      action={
        <Button className='h-9 cursor-pointer' onClick={onNewTask}>
          <PlusIcon /> New work item
        </Button>
      }
    />
  );
}
