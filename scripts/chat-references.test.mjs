// Run with node --test scripts/chat-references.test.mjs (Node 22.18+).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTextEdit,
  completePreview,
  encodeRanges,
  encodeSelection,
  exceedsLinkLimit,
  extractRefs,
  parseBody,
  replaceSelection,
  shortLabel,
  toEditable,
} from '../src/lib/chat-markup.ts';

const first = '@[Ana](staff:5)';
const second = '@[Ana](staff:6)';

function edit(body, value, caret) {
  const { text, refs } = toEditable(body);
  return encodeRanges(value, applyTextEdit(text, value, refs, caret));
}

test('a truncated inbox reference never exposes a stored title', () => {
  const token = '@[Old title](task:12)';
  for (let length = 2; length < token.length; length++) {
    const prefix = '😀'.repeat(300 - length);
    assert.equal(completePreview(prefix + token.slice(0, length)), prefix + '…');
  }
  const full = 'a'.repeat(300 - token.length) + token;
  assert.equal(completePreview(full), full);
  assert.equal(completePreview('ordinary @[text'), 'ordinary @[text');
  assert.equal(completePreview((first + ' ').repeat(18) + '@[Old title]'), (first + ' ').repeat(18) + '…');
});

test('editing either end of a same-name pair keeps the untouched ID', () => {
  const pair = first + ' ' + second;
  assert.equal(edit(pair, '@Ana', 4), first);
  assert.equal(edit(pair, '@Ana', 0), second);
  assert.equal(edit(first + ' ', '@Ana', 4), first);
  assert.equal(edit(first, '@Ana,', 5), first + ',');
  assert.equal(edit(first, '@Ana ', 5), first + ' ');
  assert.equal(edit(first, '@Anabel', 7), '@Anabel');
  assert.equal(edit(first + ' Díaz', '@AnaDíaz', 4), '@AnaDíaz');
  assert.equal(edit(first, '@Anna', 4), '@Anna');
});

test('cut and paste across identical labels preserves record order and IDs', () => {
  const a = '@[Maria](client:1)';
  const b = '@[Maria](client:2)';
  const { text, refs } = toEditable(a + ' ' + b);
  const copied = toEditable(encodeSelection(text, refs, 7, 13));
  const cut = replaceSelection(text, refs, 7, 13, toEditable(''));
  const pasted = replaceSelection(cut.text, cut.refs, 0, 0, copied);
  assert.equal(encodeRanges(pasted.text, pasted.refs), b + a + ' ');
  const replaced = replaceSelection(text, refs, 0, 6, copied);
  assert.equal(encodeRanges(replaced.text, replaced.refs), b + ' ' + b);
  assert.equal(encodeSelection(text, refs, 0, 4), '@Mar');
});

test('both paths count retained attachments and distinct inline records', () => {
  const body = '@[Same](client:1) @[Same](client:1) ' + first;
  assert.deepEqual(extractRefs(parseBody(body)), extractRefs(body));
  assert.equal(extractRefs(body).links.length, 1);
  assert.equal(exceedsLinkLimit(10, 15), false);
  assert.equal(exceedsLinkLimit(10, 16), true);
  assert.equal(exceedsLinkLimit(0, 26), true);
  assert.equal(shortLabel('  A\n  B  '), 'A B');
  assert.equal(shortLabel('x'.repeat(61)), 'x'.repeat(59) + '…');
});
