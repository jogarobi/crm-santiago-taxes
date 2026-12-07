import 'server-only';
import type { Square } from 'square';
import { square } from '@/app/api/clients';
import { ttlCache } from '@/lib/server/ttl-cache';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Square accepts ranges from 24 hours to 32 days. Stay a day under the max.
const MIN_WINDOW = DAY;
const MAX_WINDOW = 31 * DAY;
const FALLBACK_TIME_ZONE = 'America/New_York';

export type AvailabilitySegment = {
  serviceVariationId: string;
  teamMemberIds: string[];
};

export type AvailabilitySlotResult = {
  /** ISO instant, normalized with `Date.toISOString()`. */
  startAt: string;
  /** Team member of the first segment. */
  teamMemberId: string | null;
};

const timeZoneCache = ttlCache<string>(6 * HOUR, 5);
const bookableCache = ttlCache<Set<string>>(10 * 60 * 1000, 2);

/**
 * Team members Square lets customers book. A Staff row's squareId can point
 * at someone who isn't bookable, and Square rejects the whole search if one
 * of them is in the filter.
 */
async function bookableTeamMemberIds(): Promise<Set<string>> {
  return bookableCache('bookable', async () => {
    const ids = new Set<string>();
    const pages = await square.bookings.teamMemberProfiles.list({
      bookableOnly: true,
    });
    for await (const profile of pages) {
      if (profile.teamMemberId) ids.add(profile.teamMemberId);
    }
    return ids;
  });
}

/** The Square location's IANA time zone, cached for a few hours. */
export async function locationTimeZone(): Promise<string> {
  const locationId = process.env.SQUARE_LOCATION_ID;
  if (!locationId) return FALLBACK_TIME_ZONE;
  return timeZoneCache(locationId, async () => {
    const res = await square.locations.get({ locationId });
    return res.location?.timezone || FALLBACK_TIME_ZONE;
  });
}

/** Offset of `timeZone` from UTC at instant `ms`, in milliseconds. */
function zoneOffset(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return asUtc - (ms - (ms % 1000));
}

/** The instant a `yyyy-MM-dd` day starts in `timeZone`. */
export function startOfZonedDay(date: string, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let ms = guess - zoneOffset(guess, timeZone);
  // Re-check once in case the guess crossed a DST change.
  ms = guess - zoneOffset(ms, timeZone);
  return new Date(ms);
}

/**
 * Searches Square availability for one booking (one or more back-to-back
 * segments) between `start` and `end`. Past time is skipped, the range is
 * split into windows Square accepts, and results are trimmed back to the
 * requested range.
 */
export async function searchAvailability({
  start,
  end,
  segments,
}: {
  start: Date;
  end: Date;
  segments: AvailabilitySegment[];
}): Promise<AvailabilitySlotResult[]> {
  const locationId = process.env.SQUARE_LOCATION_ID;
  const from = Math.max(start.getTime(), Date.now());
  const to = end.getTime();
  if (from >= to || segments.length === 0) return [];

  const windows: Array<[number, number]> = [];
  for (let s = from; s < to; s += MAX_WINDOW) {
    const e = Math.min(s + MAX_WINDOW, to);
    windows.push([s, Math.max(e, s + MIN_WINDOW)]);
  }

  // Keep only bookable team members. A segment whose chosen staff are all
  // unbookable has no availability at all.
  const bookable = await bookableTeamMemberIds();
  const segmentFilters: Square.SegmentFilter[] = [];
  for (const seg of segments) {
    const team = seg.teamMemberIds.filter((id) => bookable.has(id));
    if (seg.teamMemberIds.length > 0 && team.length === 0) return [];
    segmentFilters.push({
      serviceVariationId: seg.serviceVariationId,
      ...(team.length > 0 ? { teamMemberIdFilter: { any: team } } : {}),
    });
  }

  const responses = await Promise.all(
    windows.map(([s, e]) =>
      square.bookings.searchAvailability({
        query: {
          filter: {
            startAtRange: {
              startAt: new Date(s).toISOString(),
              endAt: new Date(e).toISOString(),
            },
            ...(locationId ? { locationId } : {}),
            segmentFilters,
          },
        },
      }),
    ),
  );

  const seen = new Set<string>();
  const slots: AvailabilitySlotResult[] = [];
  for (const res of responses) {
    for (const a of res.availabilities ?? []) {
      if (!a.startAt) continue;
      const ms = new Date(a.startAt).getTime();
      if (ms < from || ms >= to) continue;
      const startAt = new Date(ms).toISOString();
      const teamMemberId = a.appointmentSegments?.[0]?.teamMemberId ?? null;
      const key = `${startAt}|${teamMemberId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      slots.push({ startAt, teamMemberId });
    }
  }
  return slots.sort((a, b) => a.startAt.localeCompare(b.startAt));
}
