/**
 * Stable color per service name, used for the dots and bars that tell
 * services apart (agenda, day table, case cards). Phase 6 replaces this with
 * a color editable per service; this is now only the fallback for names
 * not in the service catalog.
 */
const PALETTE = [
  '#5b4bc4', // purple
  '#1f9d74', // green
  '#e0663a', // orange
  '#d6487e', // pink
  '#3b8fe0', // blue
  '#a87b12', // amber
  '#6b7280', // gray
  '#0e9aa7', // teal
];

const KNOWN: { match: RegExp; color: string }[] = [
  { match: /tax|itin|irs|audit/i, color: PALETTE[0] },
  { match: /real estate|lease|rental/i, color: PALETTE[1] },
  { match: /notar/i, color: PALETTE[2] },
  { match: /transla|traduc/i, color: PALETTE[3] },
  { match: /bookkeep|payroll/i, color: PALETTE[4] },
];

export function serviceColor(name: string | null | undefined): string {
  if (!name) return PALETTE[6];
  const known = KNOWN.find((k) => k.match.test(name));
  if (known) return known.color;
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}
