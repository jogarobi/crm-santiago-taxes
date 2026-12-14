'use client';

import { useMemo, useState } from 'react';
import { CheckIcon, Edit2Icon, Loader2, TrashIcon, XIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { ShareInChatButton } from './chat/ShareInChat';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { ServiceBadge } from '@/components/ServiceBadge';
import {
  useDeleteTouchpoint,
  useUpdateTouchpoint,
} from '@/hooks/use-touchpoints';
import { useServices, useClientServices } from '@/hooks/use-services';
import { fmtDateTime } from '@/lib/dates';
import type { HistoryEntry } from '@/lib/types/history';
import type { TouchpointType } from '@/lib/types/touchpoint';

const TOUCHPOINT_TYPES: TouchpointType[] = [
  'Call',
  'Walk-in',
  'Appointment',
  'Email',
];
const NONE = 'none';

/** A logged touchpoint (call, walk-in, email...), editable in place. */
export function TouchpointDetailDialog({
  entry,
  onClose,
  onSaved,
}: {
  entry: HistoryEntry | null;
  onClose: () => void;
  /** Receives the entry with the saved changes applied. */
  onSaved?: (entry: HistoryEntry) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const remove = useDeleteTouchpoint();

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setEditing(false);
      setDeleteError(null);
      onClose();
    }
  };

  const handleDelete = async () => {
    if (!entry) return;
    setDeleteError(null);
    try {
      await remove.mutateAsync(entry.id);
      setConfirmDelete(false);
      handleOpenChange(false);
    } catch (err) {
      setConfirmDelete(false);
      setDeleteError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  return (
    <>
      <Dialog open={!!entry} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-2xl">
          {entry && (
            <>
              <DialogHeader>
                <DialogTitle className="mr-5 flex items-center justify-between text-xl">
                  <span>
                    {editing
                      ? 'Edit touchpoint'
                      : (entry.typeName ?? 'Touchpoint')}
                  </span>
                  {!editing && (
                    <div className="flex items-center gap-2">
                      <ShareInChatButton
                        iconOnly
                        target={{
                          entityType: 'activity',
                          entityId: entry.id,
                          label: [entry.typeName ?? 'Touchpoint', entry.partyName]
                            .filter(Boolean)
                            .join(' · '),
                        }}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="cursor-pointer"
                        aria-label="Edit touchpoint"
                        onClick={() => setEditing(true)}
                      >
                        <Edit2Icon size={14} />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="cursor-pointer text-red-600 hover:text-red-700"
                        aria-label="Delete touchpoint"
                        onClick={() => setConfirmDelete(true)}
                        disabled={remove.isPending}
                      >
                        <TrashIcon size={14} />
                      </Button>
                    </div>
                  )}
                </DialogTitle>
              </DialogHeader>
              {editing ? (
                <EditForm
                  key={entry.id}
                  entry={entry}
                  onCancel={() => setEditing(false)}
                  onSaved={(next) => {
                    setEditing(false);
                    onSaved?.(next);
                  }}
                />
              ) : (
                <div className="mt-2 flex flex-col gap-4">
                  {deleteError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                      <p className="text-sm text-red-800">{deleteError}</p>
                    </div>
                  )}
                  <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-neutral-800">
                    {entry.title}
                  </p>
                  {entry.body && (
                    <p className="border-l-2 border-neutral-200 pl-2 text-sm whitespace-pre-wrap text-neutral-700">
                      {entry.body}
                    </p>
                  )}
                  <div className="mt-3 flex flex-col gap-2 border-t pt-6 text-sm text-neutral-500">
                    <p>Logged by: {entry.staffName ?? 'System'}</p>
                    <p>Logged on: {fmtDateTime(entry.occurredAt)}</p>
                    {entry.partyName && <p>For: {entry.partyName}</p>}
                    {entry.serviceName && (
                      <p className="flex items-center gap-1.5">
                        Service:{' '}
                        <ServiceBadge name={entry.serviceName} variant="dot" />
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this touchpoint?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed from the history. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={remove.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {remove.isPending && <Loader2 className="animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function EditForm({
  entry,
  onCancel,
  onSaved,
}: {
  entry: HistoryEntry;
  onCancel: () => void;
  onSaved: (entry: HistoryEntry) => void;
}) {
  const update = useUpdateTouchpoint();
  const currentServiceId =
    entry.entity === 'service' && entry.entityId !== null
      ? String(entry.entityId)
      : NONE;
  const [type, setType] = useState<string>(entry.typeName ?? '');
  const [note, setNote] = useState(entry.title);
  const [serviceId, setServiceId] = useState(currentServiceId);
  const [error, setError] = useState<string | null>(null);

  const { data: servicesData } = useServices({ isActive: true });
  const { data: clientServicesData } = useClientServices(entry.accountId ?? 0);

  // Same choices as when logging: the client's services, else all active ones.
  // Keep the current service listed even if it's no longer offered.
  const serviceOptions = useMemo(() => {
    const options =
      entry.accountId && clientServicesData && clientServicesData.length > 0
        ? clientServicesData.map((e) => ({
            id: e.serviceId,
            name: e.service.name,
          }))
        : (servicesData?.services ?? []).map((s) => ({
            id: s.id,
            name: s.name,
          }));
    if (
      currentServiceId !== NONE &&
      entry.serviceName &&
      !options.some((o) => String(o.id) === currentServiceId)
    ) {
      options.unshift({
        id: Number(currentServiceId),
        name: entry.serviceName,
      });
    }
    return options;
  }, [entry, currentServiceId, clientServicesData, servicesData]);

  const handleSave = async () => {
    setError(null);
    if (!type) {
      setError('Please select a touchpoint type');
      return;
    }
    if (!note.trim()) {
      setError('Please enter a note');
      return;
    }
    try {
      const saved = await update.mutateAsync({
        id: entry.id,
        type: type as TouchpointType,
        note: note.trim(),
        serviceId: serviceId === NONE ? null : Number(serviceId),
      });
      onSaved({
        ...entry,
        title: saved.title,
        entity: saved.entity,
        entityId: saved.entityId,
        typeName: saved.typeName ?? entry.typeName,
        typeIcon: saved.typeIcon ?? entry.typeIcon,
        serviceName:
          saved.serviceName !== undefined
            ? saved.serviceName
            : entry.serviceName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  return (
    <div className="mt-2 flex flex-col gap-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}
      <div className="flex flex-col gap-3">
        <Label>
          Type <span className="text-red-500">*</span>
        </Label>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select touchpoint type" />
          </SelectTrigger>
          <SelectContent>
            {TOUCHPOINT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-3">
        <Label htmlFor="touchpoint-note">
          Note <span className="text-red-500">*</span>
        </Label>
        <Textarea
          id="touchpoint-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="min-h-40"
        />
      </div>
      <div className="flex flex-col gap-3">
        <Label>Servicio (Opcional)</Label>
        <Select value={serviceId} onValueChange={setServiceId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Seleccionar servicio" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Ninguno</SelectItem>
            {serviceOptions.map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={update.isPending}
        >
          <XIcon size={16} /> Cancel
        </Button>
        <Button
          type="button"
          className="cursor-pointer"
          onClick={handleSave}
          disabled={update.isPending}
        >
          {update.isPending ? (
            <Loader2 className="animate-spin" />
          ) : (
            <CheckIcon size={16} />
          )}
          Save
        </Button>
      </div>
    </div>
  );
}
