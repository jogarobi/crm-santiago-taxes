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
export function extractRefs(body: string): {
  links: ChatLinkInput[];
  mentions: number[];
} {
  const links = new Map<string, ChatLinkInput>();
  const mentions = new Set<number>();
  for (const seg of parseBody(body)) {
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

/**
 * Moves references after a text change. A reference the change touches
 * (typing inside it, or right after it, e.g. "@Ana" to "@Anabel") is
 * dropped and stays plain text; one before or after the change keeps its
 * identity, whatever other references share its name.
 */
export function applyTextEdit(
  oldText: string,
  newText: string,
  refs: RangeRef[],
  /** Caret after the change: the edit ends there, which settles ambiguous
   *  diffs (e.g. deleting the first of two identical references). */
  caret?: number,
): RangeRef[] {
  if (oldText === newText || refs.length === 0) return refs;
  const max = Math.min(oldText.length, newText.length);
  let p = 0;
  while (p < max && oldText[p] === newText[p]) p++;
  let sfx = 0;
  const tail = caret == null ? null : newText.slice(caret);
  if (tail != null && caret! <= newText.length && oldText.endsWith(tail)) {
    sfx = tail.length;
    p = Math.min(p, caret!, oldText.length - sfx);
  } else {
    while (
      sfx < max - p &&
      oldText[oldText.length - 1 - sfx] === newText[newText.length - 1 - sfx]
    ) {
      sfx++;
    }
  }
  const oldEnd = oldText.length - sfx;
  const delta = newText.length - oldText.length;
  return refs.flatMap((r) => {
    if (r.end < p) return [r];
    if (r.start >= oldEnd && r.start >= p) {
      return [{ ...r, start: r.start + delta, end: r.end + delta }];
    }
    return [];
  });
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
