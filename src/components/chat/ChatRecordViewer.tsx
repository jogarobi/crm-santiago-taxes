'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { NoteDetailDialog } from '@/components/NoteDetailDialog';
import { TouchpointDetailDialog } from '@/components/TouchpointDetailDialog';
import { useHistoryEntry } from '@/hooks/use-history';
import { useNote } from '@/hooks/use-notes';
import { useViewedRecord } from './chat-state';

/**
 * Opens records linked from chat in their own dialogs: work items in the
 * work item sheet, notes and touchpoints in their detail dialogs. Other
 * history entries go to the client or business page. Mounted once in the
 * (app) layout; opened with viewRecord().
 *
 * Data comes from the same query keys the edit dialogs invalidate (history
 * entry, note detail), so saved changes show right away.
 */
export function ChatRecordViewer() {
  const { link, close } = useViewedRecord();
  const router = useRouter();
  const activityId = link?.entityType === 'activity' ? link.entityId : null;

  const entry = useHistoryEntry(activityId);
  const isNote = entry.data?.category === 'note';
  const note = useNote(isNote && activityId != null ? activityId : 0);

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
  if (activityId == null || !entry.data) return null;

  if (isNote) {
    return note.data ? (
      <NoteDetailDialog
        open
        onOpenChange={(o) => !o && close()}
        note={note.data}
      />
    ) : null;
  }
  if (entry.data.category === 'contact') {
    return <TouchpointDetailDialog entry={entry.data} onClose={close} />;
  }
  return null;
}
