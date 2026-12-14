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

/**
 * For editing in a plain text box: the text with "@Label" in place of each
 * reference, plus the references in order.
 */
export function toEditable(body: string): { text: string; refs: Ref[] } {
  const refs: Ref[] = [];
  let text = '';
  for (const seg of parseBody(body)) {
    if (seg.kind === 'text') text += seg.text;
    else {
      refs.push({ label: seg.label, type: seg.type, id: seg.id });
      text += `@${seg.label}`;
    }
  }
  return { text, refs };
}

/**
 * Turns "@Label" occurrences back into references, in order. A reference
 * whose "@Label" was edited away is dropped (it stays plain text).
 */
export function fromEditable(text: string, refs: Ref[]): string {
  let out = '';
  let rest = text;
  for (const ref of refs) {
    const token = `@${cleanLabel(ref.label)}`;
    const at = rest.indexOf(token);
    if (at === -1) continue;
    out += rest.slice(0, at) + encodeRef(ref);
    rest = rest.slice(at + token.length);
  }
  return out + rest;
}

export function isRefType(v: string): v is RefType {
  return (REF_TYPES as string[]).includes(v);
}
