import type { ChatLinkInput, ChatLinkType } from '@/lib/types/chat';

/*
 * Inline @ references in chat messages. A reference is stored in the message
 * text as `@[Label](type:id)`, e.g. `@[Maria Lopez](client:12)` or
 * `@[Ana Ruiz](staff:5)`. The screen turns each one into a link (records) or
 * a highlighted name (people). The label is what the sender saw; records are
 * shown with their current, permission-checked title instead.
 */

export type RefType = ChatLinkType | 'staff';

export type Ref = { label: string; type: RefType; id: number };

export type Segment = { kind: 'text'; text: string } | ({ kind: 'ref' } & Ref);

const REF_TYPES: RefType[] = [
  'client',
  'business',
  'task',
  'activity',
  'appointment',
  'staff',
];

const REF_PATTERN =
  /@\[([^\[\]\n]{1,80})\]\((client|business|task|activity|appointment|staff):(\d{1,18})\)/g;

export function shortLabel(text: string | null | undefined) {
  const label = (text ?? '').replace(/\s+/g, ' ').trim();
  return label.length > 60 ? `${label.slice(0, 59)}…` : label;
}

/** chat_inbox returns at most 300 Postgres characters. Never render the
 * stored label of a reference cut off before its type and ID can be read. */
export function completePreview(body: string) {
  if (Array.from(body).length < 300) return body;
  return body.replace(/@\[[^\[\]\n]*(?:\](?:\([^)]*)?)?$/, '…');
}

export function exceedsLinkLimit(attachedCount: number, inlineCount: number) {
  return attachedCount + inlineCount > 25;
}

/** Labels can't contain brackets, parentheses or line breaks. */
export function cleanLabel(label: string) {
  return label.replace(/[\[\]()\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || '?';
}

export function encodeRef(ref: Ref) {
  return `@[${cleanLabel(ref.label)}](${ref.type}:${ref.id})`;
}

export function parseBody(body: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of body.matchAll(REF_PATTERN)) {
    const id = Number(m[3]);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    if (m.index! > last) out.push({ kind: 'text', text: body.slice(last, m.index) });
    out.push({ kind: 'ref', label: m[1], type: m[2] as RefType, id });
    last = m.index! + m[0].length;
  }
  if (last < body.length) out.push({ kind: 'text', text: body.slice(last) });
  return out;
}

/** Message text with references shown as "@Label" (previews, editing). */
export function humanize(body: string) {
  return body.replace(REF_PATTERN, (_m, label: string) => `@${label}`);
}

/** Record links and mentioned staff referenced in a message. */
export function extractRefs(body: string | Segment[]): {
  links: ChatLinkInput[];
  mentions: number[];
} {
  const links = new Map<string, ChatLinkInput>();
  const mentions = new Set<number>();
  for (const seg of typeof body === 'string' ? parseBody(body) : body) {
    if (seg.kind !== 'ref') continue;
    if (seg.type === 'staff') mentions.add(seg.id);
    else links.set(`${seg.type}:${seg.id}`, { entityType: seg.type, entityId: seg.id });
  }
  return { links: [...links.values()], mentions: [...mentions] };
}

/** A reference in a plain text box: "@Label" at text[start, end). */
export type RangeRef = Ref & { start: number; end: number };

/**
 * For editing in a plain text box: the text with "@Label" in place of each
 * reference, plus where each one sits.
 */
export function toEditable(body: string): { text: string; refs: RangeRef[] } {
  const refs: RangeRef[] = [];
  let text = '';
  for (const seg of parseBody(body)) {
    if (seg.kind === 'text') text += seg.text;
    else {
      const token = `@${seg.label}`;
      refs.push({ label: seg.label, type: seg.type, id: seg.id, start: text.length, end: text.length + token.length });
      text += token;
    }
  }
  return { text, refs };
}

/** Only whole references travel with a copied selection. */
export function encodeSelection(text: string, refs: RangeRef[], start: number, end: number) {
  const selected = refs
    .filter((ref) => ref.start >= start && ref.end <= end)
    .map((ref) => ({ ...ref, start: ref.start - start, end: ref.end - start }));
  return encodeRanges(text.slice(start, end), selected);
}

/** Replace a known selection, preserving references outside it. */
export function replaceSelection(
  text: string,
  refs: RangeRef[],
  start: number,
  end: number,
  inserted: { text: string; refs: RangeRef[] },
) {
  const value = text.slice(0, start) + inserted.text + text.slice(end);
  const delta = inserted.text.length - (end - start);
  const remaining = refs.flatMap((ref) => {
    if (ref.end <= start) {
      // Punctuation and whitespace keep a mention. Extending the name
      // (or deleting the space that separates it from a word) does not.
      if (ref.end === start && /^[\p{L}\p{M}\p{N}_]/u.test(value.slice(start))) return [];
      return [ref];
    }
    if (ref.start >= end) {
      return [{ ...ref, start: ref.start + delta, end: ref.end + delta }];
    }
    return [];
  });
  const added = inserted.refs.map((ref) => ({
    ...ref, start: start + ref.start, end: start + ref.end,
  }));
  return { text: value, refs: [...remaining, ...added] };
}

/** Infer the replaced selection from a native textarea change. The caret
 * disambiguates edits involving adjacent references with identical names. */
export function applyTextEdit(
  oldText: string,
  newText: string,
  refs: RangeRef[],
  caret: number,
): RangeRef[] {
  if (oldText === newText || refs.length === 0) return refs;
  const tail = newText.slice(caret);
  const hasUnchangedTail = oldText.endsWith(tail);
  let suffixLength = hasUnchangedTail ? tail.length : 0;
  const maxPrefix = Math.min(oldText.length, newText.length) - suffixLength;
  let prefixLength = 0;
  while (prefixLength < maxPrefix && oldText[prefixLength] === newText[prefixLength]) {
    prefixLength++;
  }
  if (!hasUnchangedTail) {
    while (
      suffixLength < maxPrefix - prefixLength &&
      oldText[oldText.length - 1 - suffixLength] === newText[newText.length - 1 - suffixLength]
    ) {
      suffixLength++;
    }
  }
  return replaceSelection(oldText, refs, prefixLength, oldText.length - suffixLength, {
    text: newText.slice(prefixLength, newText.length - suffixLength),
    refs: [],
  }).refs;
}

/** The text with each still-intact reference encoded, in document order. */
export function encodeRanges(text: string, refs: RangeRef[]): string {
  let out = '';
  let pos = 0;
  for (const r of [...refs].sort((a, b) => a.start - b.start)) {
    if (r.start < pos || text.slice(r.start, r.end) !== `@${r.label}`) continue;
    out += text.slice(pos, r.start) + encodeRef(r);
    pos = r.end;
  }
  return out + text.slice(pos);
}

export function isRefType(v: string): v is RefType {
  return (REF_TYPES as string[]).includes(v);
}
