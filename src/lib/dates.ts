import { format, parseISO, isValid } from 'date-fns';
import { enUS } from 'date-fns/locale';

/**
 * Normalizes any accepted date value into a Date.
 *
 * parseISO is used for strings (never `new Date(string)`) because it treats a
 * date-only value like "1986-12-21" as local midnight instead of UTC midnight.
 * `new Date('1986-12-21')` parses as UTC, so in US time zones it renders as the
 * day before — the classic birthday-off-by-one bug.
 */
const toDate = (v: string | Date | null | undefined): Date | null =>
  !v ? null : v instanceof Date ? v : parseISO(v);

/** "Dec 21, 1986" */
export const fmtDate = (v?: string | Date | null): string => {
  const d = toDate(v);
  return d && isValid(d) ? format(d, 'MMM d, yyyy', { locale: enUS }) : '—';
};

/** "Dec 21, 1986, 3:45 PM" */
export const fmtDateTime = (v?: string | Date | null): string => {
  const d = toDate(v);
  return d && isValid(d)
    ? format(d, 'MMM d, yyyy, h:mm a', { locale: enUS })
    : '—';
};

/**
 * Reads a stored date of birth as a local date. Accepts "YYYY-MM-DD" and,
 * as a safety net, the legacy imported day-first form ("28/2/64", years
 * 00-26 = 2000s). Never use `new Date(dob)`: it reads ISO dates as UTC (a
 * day early in the US) and slash dates month-first.
 */
export function parseBirthDate(v?: string | null): Date | null {
  if (!v) return null;
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(v.trim());
  if (slash) {
    const [, d, m, y] = slash;
    let year = Number(y);
    if (y.length === 2) year += year <= 26 ? 2000 : 1900;
    const date = new Date(year, Number(m) - 1, Number(d));
    return date.getMonth() === Number(m) - 1 ? date : null;
  }
  const date = parseISO(v);
  return isValid(date) ? date : null;
}

/** A date of birth as "Feb 28, 1964", or "—" when missing or invalid. */
export const fmtBirthDate = (v?: string | null): string => {
  const d = parseBirthDate(v);
  return d ? format(d, 'MMM d, yyyy', { locale: enUS }) : '—';
};

/** A Date (from a date picker) as the stored "YYYY-MM-DD", in local time. */
export const toDateOnly = (d: Date): string => format(d, 'yyyy-MM-dd');
