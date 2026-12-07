'use client';

import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/ui/segmented';
import { CalendarEvent, CalendarProps } from './types';
import { addDays, differenceInCalendarDays, startOfWeek } from 'date-fns';

/** `#rrggbb` at an alpha, for tinted event fills. */
function tint(hex: string, alpha: number) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const timeLabel = (d: Date) =>
  d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

/** An appointment block: tinted in its staff color, dark text on top. */
function EventChip({
  event,
  onClick,
  className,
  style,
  compact,
}: {
  event: CalendarEvent;
  onClick?: (event: CalendarEvent) => void;
  className?: string;
  style?: React.CSSProperties;
  compact?: boolean;
}) {
  const color = event.color || '#5b4bc4';
  return (
    <button
      type='button'
      className={cn(
        'flex w-full cursor-pointer flex-col items-start overflow-hidden rounded-md border px-2 py-1 text-left text-xs transition-[filter] hover:brightness-95 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        compact && 'justify-center px-1 py-0',
        className,
      )}
      title={`${event.title} · ${timeLabel(event.startDate)}–${timeLabel(event.endDate)}`}
      style={{
        backgroundColor: `color-mix(in srgb, ${color} 13%, white)`,
        borderColor: tint(color, 0.35),
        ...style,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(event);
      }}
    >
      <span className='flex w-full min-w-0 items-center gap-1.5 font-medium text-neutral-900'>
        <span
          className='size-1.5 shrink-0 rounded-full'
          style={{ backgroundColor: color }}
        />
        <span className='truncate leading-tight'>{event.title}</span>
      </span>
      {!compact && (
        <span className='w-full truncate pl-3 leading-tight text-neutral-600 tabular-nums'>
          {timeLabel(event.startDate)}
        </span>
      )}
    </button>
  );
}

/** Hour lines solid, half-hours dashed, quarter-hours unruled. */
const rule = (minute: number) =>
  minute === 0
    ? 'border-t border-neutral-200'
    : minute === 30
      ? 'border-t border-dashed border-neutral-100'
      : '';

const QUARTER_HOUR = 15 * 60 * 1000;
const FIRST_MINUTE = 6 * 60;
const LAST_MINUTE = 21 * 60;
const SLOT_HEIGHT = 18;
const SLOTS = Array.from(
  { length: (LAST_MINUTE - FIRST_MINUTE) / 15 },
  (_, index) => FIRST_MINUTE + index * 15,
);

function minuteOnDay(date: Date, day: Date) {
  return (
    differenceInCalendarDays(date, day) * 1440 +
    date.getHours() * 60 +
    date.getMinutes() +
    date.getSeconds() / 60
  );
}

function positionEvents(events: CalendarEvent[], day: Date) {
  const blocks = events
    .map((event) => ({
      event,
      start: Math.max(FIRST_MINUTE, minuteOnDay(event.startDate, day)),
      end: Math.min(LAST_MINUTE, minuteOnDay(event.endDate, day)),
      lane: 0,
      columns: 1,
    }))
    .filter(({ start, end }) => end > start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  let clusterStart = 0;
  let laneEnds: number[] = [];
  let clusterEnd = 0;

  for (const [index, block] of blocks.entries()) {
    if (block.start >= clusterEnd) {
      for (const previous of blocks.slice(clusterStart, index)) {
        previous.columns = laneEnds.length;
      }
      clusterStart = index;
      laneEnds = [];
    }
    const freeLane = laneEnds.findIndex((end) => end <= block.start);
    block.lane = freeLane < 0 ? laneEnds.length : freeLane;
    laneEnds[block.lane] = block.end;
    clusterEnd = Math.max(clusterEnd, block.end);
  }
  for (const block of blocks.slice(clusterStart))
    block.columns = laneEnds.length;
  return blocks;
}

const Calendar: React.FC<CalendarProps> = ({
  events = [],
  view,
  currentDate,
  availableSlots,
  onEventClick,
  onDateClick,
  onTimeSlotClick,
  onDateChange,
  onViewChange,
  className,
  headerActions,
}) => {
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  // Earliest available start in each 15-minute cell, keyed by cell index.
  const slotByCell = useMemo(() => {
    const map = new Map<number, Date>();
    for (const iso of availableSlots) {
      const ms = new Date(iso).getTime();
      if (Number.isNaN(ms)) continue;
      const key = Math.floor(ms / QUARTER_HOUR);
      const prev = map.get(key);
      if (!prev || ms < prev.getTime()) map.set(key, new Date(ms));
    }
    return map;
  }, [availableSlots]);
  const slotIn = (cellStart: Date) =>
    slotByCell.get(Math.floor(cellStart.getTime() / QUARTER_HOUR));

  const navigateDate = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);

    switch (view) {
      case 'day':
        newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
        break;
      case 'week':
        newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
        break;
      case 'month':
        newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
        break;
    }

    onDateChange(newDate);
  };

  const getDateTitle = () => {
    switch (view) {
      case 'day':
        return currentDate.toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
      case 'week':
        const startOfWeek = new Date(currentDate);
        startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);

        return `${startOfWeek.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })} - ${endOfWeek.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}`;
      case 'month':
        return currentDate.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
        });
      default:
        return '';
    }
  };

  const currentDayHasEvents = () => {
    return events.some((event) => {
      const eventDate = new Date(event.startDate);
      return eventDate.toDateString() === currentDate.toDateString();
    });
  };

  const renderTimeGrid = () => {
    const week = view === 'week';
    const start = startOfWeek(currentDate);
    const days = week
      ? Array.from({ length: 7 }, (_, index) => addDays(start, index))
      : [currentDate];
    const columns = week
      ? 'grid-cols-[3.75rem_repeat(7,minmax(0,1fr))] min-w-[49rem]'
      : 'grid-cols-[3.75rem_minmax(0,1fr)]';

    return (
      <div className='min-h-0 flex-1 overflow-auto'>
        <div className={cn('grid', columns)}>
          {week && (
            <div className='sticky top-0 z-20 col-span-full grid grid-cols-subgrid border-b bg-background'>
              <div />
              {days.map((day) => {
                const isToday = day.toDateString() === today.toDateString();
                return (
                  <div
                    key={day.toDateString()}
                    className='flex items-center justify-center gap-2 border-l px-2 py-2'
                  >
                    <span className='text-xs font-medium text-neutral-600'>
                      {day.toLocaleDateString('en-US', { weekday: 'short' })}
                    </span>
                    <time
                      aria-current={isToday ? 'date' : undefined}
                      className={cn(
                        'grid size-7 place-items-center rounded-full text-sm font-semibold tabular-nums',
                        isToday && 'bg-brand text-brand-foreground',
                      )}
                    >
                      {day.getDate()}
                    </time>
                  </div>
                );
              })}
            </div>
          )}

          <div aria-hidden='true'>
            {SLOTS.map((minute) => (
              <div
                key={minute}
                className='pr-2 pt-0.5 text-right text-xs text-neutral-600 tabular-nums'
                style={{ height: SLOT_HEIGHT }}
              >
                {minute % 60 === 0 &&
                  `${(minute / 60) % 12 || 12} ${minute < 720 ? 'AM' : 'PM'}`}
              </div>
            ))}
          </div>
          {days.map((day) => (
            <div key={day.toDateString()} className='relative min-w-0 border-l'>
              {SLOTS.map((minute) => {
                const cell = new Date(day);
                cell.setHours(0, minute, 0, 0);
                const slot = slotIn(cell);
                const bookable =
                  slot && slot >= now && onTimeSlotClick;
                const className = cn('block w-full', rule(minute % 60));
                const style = { height: SLOT_HEIGHT };
                return bookable ? (
                  <button
                    key={minute}
                    type='button'
                    aria-label={`Book ${day.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} at ${timeLabel(slot)}`}
                    className={cn(
                      className,
                      'flex cursor-pointer items-center justify-end pr-1 text-brand/80 hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-ring focus-visible:outline-offset-[-2px]',
                    )}
                    style={style}
                    onClick={() => {
                      if (slot.getTime() >= Date.now()) bookable(slot);
                    }}
                  >
                    <PlusIcon aria-hidden='true' className='size-3' />
                  </button>
                ) : (
                  <div key={minute} className={className} style={style} />
                );
              })}
              <div className='pointer-events-none absolute inset-y-0 right-5 left-0.5'>
                {positionEvents(events, day).map(
                  ({ event, start, end, lane, columns }) => {
                    const height = ((end - start) / 15) * SLOT_HEIGHT;
                    return (
                      <EventChip
                        key={event.id}
                        event={event}
                        onClick={onEventClick}
                        compact={height < 33}
                        className={cn(
                        'pointer-events-auto absolute z-10 w-auto',
                        columns > 1 && 'px-1 [&>span:last-child]:pl-0',
                      )}
                        style={{
                          top: ((start - FIRST_MINUTE) / 15) * SLOT_HEIGHT,
                          height,
                          left: `calc(${(lane / columns) * 100}% + 1px)`,
                          width: `calc(${100 / columns}% - 2px)`,
                        }}
                      />
                    );
                  },
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderMonthView = () => {
    const firstDayOfMonth = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      1,
    );
    const startCalendar = new Date(firstDayOfMonth);

    const firstDayWeekday = firstDayOfMonth.getDay();
    startCalendar.setDate(firstDayOfMonth.getDate() - firstDayWeekday);

    const calendarDays = [];
    const totalDays = 42;

    for (let i = 0; i < totalDays; i++) {
      const day = new Date(startCalendar);
      day.setDate(startCalendar.getDate() + i);
      calendarDays.push(day);
    }

    return (
      <div className='flex-1'>
        <div className='grid grid-cols-7 gap-0 h-full'>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, idx) => (
            <div
              key={day}
              className={cn(
                'border-b bg-neutral-50/70 p-2 text-center text-[11px] font-medium tracking-wide text-neutral-500 uppercase',
                idx !== 6 && 'border-r',
              )}
            >
              {day}
            </div>
          ))}

          {calendarDays.map((day, index) => {
            const dayEvents = events.filter((event) => {
              const eventDate = new Date(event.startDate);
              return eventDate.toDateString() === day.toDateString();
            });

            const isCurrentMonth = day.getMonth() === currentDate.getMonth();
            const isToday = day.toDateString() === today.toDateString();
            const isBottomRow = index >= 35;
            const isRightEdge = (index + 1) % 7 === 0;

            return (
              <div
                key={`${day.toDateString()}-${index}`}
                className={cn(
                  'min-h-24 cursor-pointer p-2 transition-colors hover:bg-brand-soft/40',
                  !isBottomRow && 'border-b',
                  !isRightEdge && 'border-r',
                  !isCurrentMonth && 'bg-neutral-50/70 text-neutral-400',
                )}
                onClick={() => onDateClick?.(day)}
              >
                <div
                  className={cn(
                    'mb-1 grid size-7 place-items-center rounded-full text-sm tabular-nums',
                    isToday && 'bg-purple font-semibold text-white',
                  )}
                >
                  {day.getDate()}
                </div>
                <div className='space-y-1'>
                  {dayEvents.slice(0, 3).map((event) => (
                    <EventChip
                      key={event.id}
                      event={event}
                      onClick={onEventClick}
                    />
                  ))}
                  {dayEvents.length > 3 && (
                    <div className='px-1 text-xs text-neutral-500'>
                      +{dayEvents.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-xs',
        className,
      )}
    >
      <div className='flex flex-wrap items-center justify-between gap-3 border-b p-4'>
        <div className='flex items-center gap-4'>
          <div className='flex items-center gap-1.5'>
            <Button
              variant='outline'
              size='icon-sm'
              aria-label='Previous'
              onClick={() => navigateDate('prev')}
            >
              <ChevronLeft className='w-4 h-4' />
            </Button>
            <Button
              variant='outline'
              size='icon-sm'
              aria-label='Next'
              onClick={() => navigateDate('next')}
            >
              <ChevronRight className='w-4 h-4' />
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={() => onDateChange(new Date())}
            >
              Today
            </Button>
          </div>
          <div className='flex items-center space-x-2'>
            <h2 className='text-base font-semibold text-neutral-900'>
              {getDateTitle()}
            </h2>
            {view === 'day' && currentDayHasEvents() && (
              <div className='w-2 h-2 bg-purple rounded-full'></div>
            )}
          </div>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          {headerActions}
          {view !== 'month' && onTimeSlotClick && (
            <span className='flex items-center gap-1 text-xs text-neutral-600'>
              <PlusIcon className='size-3 text-brand' aria-hidden='true' />{' '}
              Available start
            </span>
          )}
          <Segmented
            label='Calendar view'
            value={view}
            onChange={onViewChange}
            options={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
          />
        </div>
      </div>

      {view !== 'month' && renderTimeGrid()}
      {view === 'month' && (
        <div className='min-h-0 flex-1 overflow-auto'>{renderMonthView()}</div>
      )}
    </div>
  );
};

export default Calendar;
