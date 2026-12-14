'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { NoteDetailDialog } from '@/components/NoteDetailDialog';
import { TouchpointDetailDialog } from '@/components/TouchpointDetailDialog';
import { toNote } from '@/components/HistoryTab';
import type { HistoryEntry, HistoryPage } from '@/lib/types/history';
import { useViewedRecord } from './chat-state';

async function fetchEntry(id: number): Promise<HistoryEntry | null> {
  const res = await fetch(`/api/history?id=${id}&limit=1`);
  if (!res.ok) throw new Error('Could not open this record');
  const page: HistoryPage = await res.json();
  return page.entries[0] ?? null;
}

/**
 * Opens records linked from chat in their own dialogs: work items in the
 * work item sheet, notes and touchpoints in their detail dialogs. Other
 * history entries go to the client or business page. Mounted once in the
 * (app) layout; opened with viewRecord().
 */
export function ChatRecordViewer() {
  const { link, close } = useViewedRecord();
  const router = useRouter();
  const activityId = link?.entityType === 'activity' ? link.entityId : null;

  const entry = useQuery({
    queryKey: ['chat', 'record', 'activity', activityId],
    queryFn: () => fetchEntry(activityId!),
    enabled: activityId != null,
    staleTime: 0,
  });

  // Entries without their own dialog, or that are gone.
  useEffect(() => {
    if (activityId == null || entry.isLoading) return;
    if (entry.isError || !entry.data) {
      toast.error('This record isn’t available anymore');
      close();
      return;
    }
    const e = entry.data;
    if (e.category !== 'note' && e.category !== 'contact') {
      close();
      if (e.partyHref) router.push(e.partyHref);
    }
  }, [activityId, entry.isLoading, entry.isError, entry.data, close, router]);

  if (link?.entityType === 'task') {
    return <TaskSheet taskId={link.entityId} onOpenChange={(o) => !o && close()} />;
  }

  const e = activityId != null ? entry.data : null;
  if (e?.category === 'note') {
    return (
      <NoteDetailDialog
        open
        onOpenChange={(o) => !o && close()}
        note={toNote(e)}
      />
    );
  }
  if (e?.category === 'contact') {
    return <TouchpointDetailDialog entry={e} onClose={close} />;
  }
  return null;
}
