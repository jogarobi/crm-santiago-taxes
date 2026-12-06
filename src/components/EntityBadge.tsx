import { cn } from '@/lib/utils';
import { toTitleCase } from '@/lib/utils/string';

/** Abbreviations that stay in capitals ("LLC", not "Llc"). */
const ACRONYM = /^(llc|pllc|lp|llp|inc|pc|dba)$/i;

/** Entity names are stored in capitals; show them in a readable case. */
export function entityLabel(name: string) {
  return name
    .split(/\s+/)
    .map((w) => (ACRONYM.test(w) ? w.toUpperCase() : toTitleCase(w)))
    .join(' ');
}

function tone(name: string) {
  const n = name.toLowerCase();
  if (n.includes('llc')) return 'bg-brand-soft text-brand';
  if (n.includes('corp') || n.includes('inc'))
    return 'bg-blue-50 text-blue-700';
  if (n.includes('sole') || n.includes('dba'))
    return 'bg-amber-50 text-amber-800';
  if (n.includes('partner')) return 'bg-emerald-50 text-emerald-700';
  return 'bg-neutral-100 text-neutral-700';
}

/** A business's legal entity type (LLC, Corporation, …) as a small pill. */
export function EntityBadge({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tone(name),
        className,
      )}
    >
      {entityLabel(name)}
    </span>
  );
}
