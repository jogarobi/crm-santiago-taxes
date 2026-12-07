import { NextResponse } from 'next/server';
import { z } from 'zod';
import { apiRequirePermission } from '@/lib/auth-utils';
import {
  locationTimeZone,
  searchAvailability,
  startOfZonedDay,
} from '@/lib/server/availability';

const DAY = 24 * 60 * 60 * 1000;

const bodySchema = z
  .object({
    /** ISO range to search. */
    start: z.iso.datetime({ offset: true }).optional(),
    end: z.iso.datetime({ offset: true }).optional(),
    /** Or one `yyyy-MM-dd` day in the location's time zone. */
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    /** Services booked back to back. Usually one. */
    segments: z
      .array(
        z.object({
          serviceVariationId: z.string().min(1),
          teamMemberIds: z.array(z.string().min(1)).max(50).default([]),
        }),
      )
      .min(1)
      .max(10),
  })
  .refine((b) => b.date || (b.start && b.end), {
    message: 'Send date, or start and end',
  });

/**
 * POST /api/appointments/search-availability
 * Returns bookable start times from Square and the location's time zone.
 */
export async function POST(request: Request) {
  const auth = await apiRequirePermission({ appointment: ['read'] });
  if (!auth.ok) return auth.response;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid request',
        message: parsed.error.issues[0]?.message,
      },
      { status: 400 },
    );
  }
  const body = parsed.data;

  try {
    const timeZone = await locationTimeZone();
    let start: Date;
    let end: Date;
    if (body.date) {
      start = startOfZonedDay(body.date, timeZone);
      end = new Date(start.getTime() + DAY);
    } else {
      start = new Date(body.start!);
      end = new Date(body.end!);
    }
    if (end.getTime() - start.getTime() > 93 * DAY) {
      return NextResponse.json(
        {
          success: false,
          error: 'Range too long',
          message: 'Search at most 93 days',
        },
        { status: 400 },
      );
    }

    const slots = await searchAvailability({
      start,
      end,
      segments: body.segments,
    });
    return NextResponse.json({ success: true, timeZone, slots });
  } catch (error) {
    console.error(
      'Error searching availability:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      {
        success: false,
        error: 'Square availability search failed',
        message: 'Could not load availability from Square. Try again.',
      },
      { status: 502 },
    );
  }
}
