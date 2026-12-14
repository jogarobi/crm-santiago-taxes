'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AtSignIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Loader2,
  SendHorizontalIcon,
  StickyNoteIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';
import { AttachPicker, type Attachment } from './AttachPicker';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useChatReferences } from '@/hooks/use-chat';
import {
  applyTextEdit,
  cleanLabel,
  encodeRanges,
  encodeSelection,
  replaceSelection,
  toEditable,
  type RangeRef,
  type RefType,
} from '@/lib/chat-markup';
import type { ChatMember, ChatReference } from '@/lib/types/chat';
import { cn } from '@/lib/utils';
import { Avatar, referenceDetail } from './chat-format';

const CHAT_CLIPBOARD = 'application/x-santiago-chat';

const ICONS: Record<RefType, typeof UserIcon> = {
  client: UserIcon,
  business: Building2Icon,
  task: BriefcaseIcon,
  activity: StickyNoteIcon,
  appointment: CalendarIcon,
  staff: UsersIcon,
};

type Option =
  | { kind: 'person'; member: ChatMember }
  | { kind: 'record'; ref: ChatReference };

/**
 * The "@query" being typed right before the caret, if any. An @ that starts
 * a finished reference never reopens the picker.
 */
function activeMention(text: string, caret: number, refs: RangeRef[]) {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at === -1) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  if (refs.some((r) => r.start <= at && at < r.end)) return null;
  const query = before.slice(at + 1);
  if (query.length > 40 || /\n/.test(query) || /\s{2}/.test(query)) return null;
  return { start: at, query };
}

/** Touch screens: Enter adds a new line and the send button sends. */
function isCoarsePointer() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches
  );
}

/**
 * Text box with @ references. Typing "@" offers people in the conversation
 * (a mention notifies them) and records: clients, businesses and work items
 * by name, and a client's or business's work items, notes, touchpoints and
 * appointments after opening them. References are kept as "@Label" in the
 * box and stored as markup when sent.
 */
export function useMentionInput({
  textareaRef: ref,
  members,
  meId,
  initialText = '',
  initialRefs = [],
}: {
  /** The text box; owned by the caller. */
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  members: ChatMember[];
  meId: number | undefined;
  initialText?: string;
  initialRefs?: RangeRef[];
}) {
  const [text, setText] = useState(initialText);
  const [refs, setRefs] = useState<RangeRef[]>(initialRefs);
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [drill, setDrill] = useState<ChatReference | null>(null);
  const [active, setActive] = useState(0);

  const query = mention?.query.trim() ?? '';
  const people = useMemo(
    () =>
      mention && !drill
        ? members
            .filter((m) => m.staffId !== meId && m.active)
            .filter((m) => m.name.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 5)
        : [],
    [mention, drill, members, meId, query],
  );
  const search = useChatReferences(
    drill
      ? drill.type === 'client'
        ? { clientId: drill.id }
        : { businessId: drill.id }
      : mention && query.length >= 2
        ? { q: query }
        : null,
  );
  // Never offer results from a previous search while the new one loads.
  const records = search.isPlaceholderData ? [] : (search.data ?? []);
  const options: Option[] = [
    ...people.map((member) => ({ kind: 'person' as const, member })),
    ...records.map((r) => ({ kind: 'record' as const, ref: r })),
  ];
  const open = mention != null;

  const update = (value: string, caret: number) => {
    const nextRefs = applyTextEdit(text, value, refs, caret);
    setText(value);
    setRefs(nextRefs);
    const next = activeMention(value, caret, nextRefs);
    // Unchanged query (e.g. the caret moved): keep the list as it is.
    if (next?.start === mention?.start && next?.query === mention?.query) return;
    setMention(next);
    // A new query leaves any opened client or business.
    setDrill(null);
    setActive(0);
  };

  const close = () => {
    setMention(null);
    setDrill(null);
  };

  const replace = (
    start: number,
    end: number,
    inserted: { text: string; refs: RangeRef[] },
  ) => {
    const next = replaceSelection(text, refs, start, end, inserted);
    setText(next.text);
    setRefs(next.refs);
    close();
    requestAnimationFrame(() => {
      const caret = start + inserted.text.length;
      ref.current?.focus();
      ref.current?.setSelectionRange(caret, caret);
    });
  };

  // Other apps receive readable text. Chat can also restore the exact IDs,
  // even when two selections have identical visible names.
  const copy = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const { selectionStart: start, selectionEnd: end } = event.currentTarget;
    const plain = text.slice(start, end);
    const encoded = encodeSelection(text, refs, start, end);
    if (plain === encoded) return;
    event.clipboardData.setData('text/plain', plain);
    event.clipboardData.setData(CHAT_CLIPBOARD, encoded);
    event.preventDefault();
    if (event.type === 'cut') replace(start, end, { text: '', refs: [] });
  };

  const paste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const encoded = event.clipboardData.getData(CHAT_CLIPBOARD);
    if (!encoded) return;
    const inserted = toEditable(encoded);
    const plain = event.clipboardData.getData('text/plain').replace(/\r\n/g, '\n');
    if (inserted.text !== plain || !inserted.refs.length) return;
    const { selectionStart: start, selectionEnd: end, maxLength } = event.currentTarget;
    if (text.length - (end - start) + plain.length > maxLength) return;
    event.preventDefault();
    replace(start, end, inserted);
  };

  const insert = (label: string, type: RefType, id: number) => {
    if (!mention) return;
    const clean = cleanLabel(label);
    replace(mention.start, ref.current?.selectionStart ?? text.length, {
      text: `@${clean} `,
      refs: [{ label: clean, type, id, start: 0, end: clean.length + 1 }],
    });
  };

  const choose = (o: Option) => {
    if (o.kind === 'person') {
      insert(o.member.name, 'staff', o.member.staffId);
    } else if (o.ref.drill && !drill) {
      setDrill(o.ref);
      setActive(0);
    } else {
      insert(o.ref.label, o.ref.type, o.ref.id);
    }
  };

  /** Starts an @ at the caret (the @ button). */
  const startMention = () => {
    const el = ref.current;
    const caret = el?.selectionStart ?? text.length;
    const needsSpace = caret > 0 && !/\s/.test(text[caret - 1]);
    const value = `${text.slice(0, caret)}${needsSpace ? ' ' : ''}@${text.slice(caret)}`;
    const pos = caret + (needsSpace ? 2 : 1);
    update(value, pos);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  const loading = search.isFetching && records.length === 0;

  /**
   * Handles keys while the picker is open; returns true when the key was
   * used. Enter never sends while the picker is open (it picks, or closes the
   * empty list); Shift+Enter still adds a line.
   */
  const onPickerKey = (e: React.KeyboardEvent) => {
    if (!open) return false;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (drill) setDrill(null);
      else close();
      return true;
    }
    if (e.key === 'Enter' && !e.shiftKey && options.length === 0) {
      e.preventDefault();
      if (!loading) close();
      return true;
    }
    if (options.length === 0) return false;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
      return true;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + options.length) % options.length);
      return true;
    }
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
      e.preventDefault();
      choose(options[Math.min(active, options.length - 1)]);
      return true;
    }
    return false;
  };

  /** The text with references encoded, ready to send. */
  const encoded = () => encodeRanges(text, refs);

  const reset = () => {
    setText('');
    setRefs([]);
    close();
  };

  return {
    text,
    clipboard: { onCopy: copy, onCut: copy, onPaste: paste },
    update,
    open,
    drill,
    setDrill,
    query,
    options,
    active,
    setActive,
    loading,
    choose,
    close,
    startMention,
    onPickerKey,
    encoded,
    reset,
  };
}

export type MentionInput = ReturnType<typeof useMentionInput>;

/** The list of @ suggestions, shown above the text box. */
export function MentionPicker({ input }: { input: MentionInput }) {
  const listId = useId();
  const { options, active, drill, query, loading, open } = input;

  // Keep the highlighted option in view while using the arrow keys.
  useEffect(() => {
    if (!open) return;
    document
      .getElementById(`${listId}-${active}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, active, listId]);

  if (!open) return null;
  const hint = drill
    ? null
    : query.length < 2
      ? 'Type a name, or 2+ letters to search clients, businesses and work items'
      : null;

  return (
    <div
      className='absolute inset-x-2 bottom-full z-10 mb-1 max-h-[min(18rem,40dvh)] overflow-y-auto overscroll-contain rounded-lg border bg-white p-1 shadow-lg'
      role='listbox'
      aria-label='Suggestions'
      onMouseDown={(e) => e.preventDefault()}
    >
      {drill && (
        <button
          type='button'
          className='mb-1 flex min-h-9 w-full items-center gap-1 rounded-md px-2 text-left text-xs font-medium text-muted-foreground hover:bg-neutral-100'
          onClick={() => input.setDrill(null)}
        >
          <ChevronLeftIcon className='size-4' /> {drill.label}
        </button>
      )}
      {options.map((o, i) => {
        const isActive = i === active;
        const common = cn(
          'flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
          isActive ? 'bg-brand-soft' : 'hover:bg-neutral-100',
        );
        if (o.kind === 'person') {
          return (
            <button
              key={`p${o.member.staffId}`}
              id={`${listId}-${i}`}
              type='button'
              role='option'
              aria-selected={isActive}
              className={common}
              onMouseEnter={() => input.setActive(i)}
              onClick={() => input.choose(o)}
            >
              <Avatar name={o.member.name} className='size-6 text-[10px]' />
              <span className='flex-1 truncate'>{o.member.name}</span>
              <span className='text-xs text-muted-foreground'>Mention</span>
            </button>
          );
        }
        const Icon = ICONS[o.ref.type];
        return (
          <button
            key={`${o.ref.type}${o.ref.id}`}
            id={`${listId}-${i}`}
            type='button'
            role='option'
            aria-selected={isActive}
            className={common}
            onMouseEnter={() => input.setActive(i)}
            onClick={() => input.choose(o)}
          >
            <Icon className='size-4 shrink-0 text-muted-foreground' />
            <span className='min-w-0 flex-1'>
              <span className='block truncate'>{o.ref.label}</span>
              <span className='block truncate text-xs text-muted-foreground'>
                {referenceDetail(o.ref)}
              </span>
            </span>
            {o.ref.drill && !drill && (
              <ChevronRightIcon
                className='size-4 shrink-0 text-muted-foreground'
                aria-label='Show their records'
              />
            )}
          </button>
        );
      })}
      {loading && (
        <div className='flex items-center gap-2 px-2 py-2 text-sm text-muted-foreground'>
          <Loader2 className='size-4 animate-spin' /> Searching…
        </div>
      )}
      {!loading && options.length === 0 && (
        <p className='px-2 py-2 text-sm text-muted-foreground'>
          {hint ?? 'No matches.'}
        </p>
      )}
      {!loading && options.length > 0 && hint && (
        <p className='px-2 pt-1 pb-0.5 text-xs text-muted-foreground'>{hint}</p>
      )}
    </div>
  );
}

const MAX_ATTACHMENTS = 10;

/**
 * Message box for a thread: @ references inline, records attached as chips
 * with the paperclip, Enter to send.
 */
export function MentionComposer({
  members,
  meId,
  onSend,
}: {
  members: ChatMember[];
  meId: number | undefined;
  onSend: (body: string, attachments: Attachment[]) => void;
}) {
  const el = useRef<HTMLTextAreaElement>(null);
  const input = useMentionInput({ textareaRef: el, members, meId });
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const attach = (a: Attachment) =>
    setAttachments((list) =>
      list.some((x) => x.entityType === a.entityType && x.entityId === a.entityId)
        ? list
        : [...list, a].slice(0, MAX_ATTACHMENTS),
    );

  // Grow with the text, up to a few lines.
  useEffect(() => {
    const t = el.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${Math.min(t.scrollHeight, 160)}px`;
  }, [input.text]);

  const canSend = input.text.trim().length > 0 || attachments.length > 0;
  const submit = () => {
    if (!canSend) return;
    onSend(input.encoded().trim(), attachments);
    input.reset();
    setAttachments([]);
    el.current?.focus();
  };

  return (
    <form
      className='relative border-t p-2'
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <MentionPicker input={input} />
      {attachments.length > 0 && (
        <ul className='mb-2 flex flex-wrap gap-1.5' aria-label='Attached records'>
          {attachments.map((a) => {
            const Icon = ICONS[a.entityType];
            return (
              <li
                key={`${a.entityType}:${a.entityId}`}
                className='inline-flex max-w-full items-center gap-1 rounded-md border bg-neutral-50 py-0.5 pr-0.5 pl-2 text-xs'
              >
                <Icon className='size-3.5 shrink-0 text-muted-foreground' />
                <span className='truncate'>{a.label}</span>
                <button
                  type='button'
                  className='inline-flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-neutral-200 hover:text-foreground'
                  aria-label={`Remove ${a.label}`}
                  onClick={() =>
                    setAttachments((list) =>
                      list.filter(
                        (x) => !(x.entityType === a.entityType && x.entityId === a.entityId),
                      ),
                    )
                  }
                >
                  <XIcon className='size-3.5' />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className='flex items-end gap-0.5'>
        <AttachPicker onPick={attach} disabled={attachments.length >= MAX_ATTACHMENTS} />
        <Button
          type='button'
          variant='ghost'
          size='icon'
          className='shrink-0'
          aria-label='Mention someone or reference a record'
          title='Mention someone or reference a record'
          onClick={input.startMention}
        >
          <AtSignIcon />
        </Button>
        <Textarea
          ref={el}
          {...input.clipboard}
          rows={1}
          value={input.text}
          maxLength={3000}
          onChange={(e) =>
            input.update(e.target.value, e.target.selectionStart ?? e.target.value.length)
          }
          onSelect={(e) => {
            const t = e.currentTarget;
            if (t.selectionStart === t.selectionEnd) {
              input.update(t.value, t.selectionStart);
            }
          }}
          onBlur={() => setTimeout(input.close, 150)}
          placeholder='Write a message. Type @ to mention or reference'
          aria-label='Message'
          aria-autocomplete='list'
          aria-expanded={input.open}
          className='max-h-40 min-h-10 resize-none py-2 text-base sm:text-sm'
          onKeyDown={(e) => {
            // Never act on keys that finish an IME composition.
            if (e.nativeEvent.isComposing) return;
            if (input.onPickerKey(e)) return;
            if (e.key === 'Enter' && !e.shiftKey && !isCoarsePointer()) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <Button
          type='submit'
          size='icon'
          disabled={!canSend}
          aria-label='Send'
          className='shrink-0'
        >
          <SendHorizontalIcon />
        </Button>
      </div>
    </form>
  );
}
