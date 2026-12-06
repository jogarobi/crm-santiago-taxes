'use client';

import { Fragment } from 'react/jsx-runtime';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/ui/segmented';
import { CalendarEvent, CalendarProps } from './types';
import { startOfWeek } from 'date-fns';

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
}: {
  event: CalendarEvent;
  onClick?: (event: CalendarEvent) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const color = event.color || '#5b4bc4';
  return (
    <button
      type='button'
      className={cn(
        'flex w-full cursor-pointer flex-col items-start overflow-hidden rounded-md border px-2 py-1 text-left text-xs transition-[filter] hover:brightness-95 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        className,
      )}
      style={{
        backgroundColor: tint(color, 0.12),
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
      <span className='truncate pl-3 leading-tight text-neutral-600 tabular-nums'>
        {timeLabel(event.startDate)}
      </span>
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

const slotState = (unavailable: boolean, hasEvents: boolean) =>
  hasEvents
    ? cn('cursor-pointer', unavailable && 'bg-neutral-100/70')
    : unavailable
      ? 'cursor-not-allowed bg-neutral-100/70'
      : 'cursor-pointer hover:bg-brand-soft/60';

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
  const today = new Date();
  today.setHours(0, 0, 0, 0);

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

  const renderDayView = () => {
    const dayEvents = events.filter((event) => {
      const eventDate = new Date(event.startDate);
      return eventDate.toDateString() === currentDate.toDateString();
    });

    const hours = Array.from({ length: 15 }, (_, i) => i + 6);
    const timeSlots = [];

    for (const hour of hours) {
      for (let minute = 0; minute < 60; minute += 15) {
        timeSlots.push({ hour, minute });
      }
    }

    const getEventsForSlot = (hour: number, minute: number) => {
      return dayEvents.filter((event) => {
        const eventStart = event.startDate;
        const eventHour = eventStart.getHours();
        const eventMinute = eventStart.getMinutes();

        return (
          eventHour === hour &&
          eventMinute >= minute &&
          eventMinute < minute + 15
        );
      });
    };

    return (
      <div className='flex-1 overflow-y-auto'>
        <div className='grid grid-cols-[60px_1fr] gap-0'>
          {timeSlots.map(({ hour, minute }) => {
            const slotEvents = getEventsForSlot(hour, minute);
            const isHourStart = minute === 0;

            const slotDateTime = new Date(currentDate);
            slotDateTime.setHours(hour, minute, 0, 0);
            const formattedSlot = slotDateTime
              .toISOString()
              .replace('.000Z', 'Z');

            // Check 15 minutes before to cover the full 30-minute availability window
            const slotDateTime15MinBefore = new Date(currentDate);
            slotDateTime15MinBefore.setHours(hour, minute - 15, 0, 0);
            const formattedSlot15MinBefore = slotDateTime15MinBefore
              .toISOString()
              .replace('.000Z', 'Z');

            const now = new Date();
            const isInPast = slotDateTime < now;
            // Available if this exact slot OR if a 30-min block started 15 min ago
            const isAvailableForBooking =
              availableSlots.includes(formattedSlot) ||
              (minute % 30 === 15 &&
                availableSlots.includes(formattedSlot15MinBefore));
            const isUnavailable = isInPast || !isAvailableForBooking;

            return (
              <Fragment key={`${hour}-${minute}`}>
                <div className='min-h-[15px] border-r pr-2 text-right text-[11px] leading-none text-neutral-400 tabular-nums'>
                  {isHourStart && (
                    <>
                      {hour === 0
                        ? '12 AM'
                        : hour <= 12
                          ? `${hour} ${hour === 12 ? 'PM' : 'AM'}`
                          : `${hour - 12} PM`}
                    </>
                  )}
                </div>
                <div
                  className={cn(
                    'relative min-h-[15px] p-1 transition-colors',
                    rule(minute),
                    slotState(isUnavailable, slotEvents.length > 0),
                  )}
                  onClick={() => {
                    if (
                      onTimeSlotClick &&
                      slotEvents.length === 0 &&
                      !isUnavailable
                    ) {
                      onTimeSlotClick(slotDateTime);
                    }
                  }}
                >
                  {slotEvents.map((event) => {
                    const durationMinutes = Math.round(
                      (event.endDate.getTime() - event.startDate.getTime()) /
                        (1000 * 60),
                    );
                    const height = Math.max(
                      Math.round(durationMinutes / 15) * 15,
                      60,
                    );

                    return (
                      <EventChip
                        key={event.id}
                        event={event}
                        onClick={onEventClick}
                        className='absolute right-1 left-1 z-10 w-auto'
                        style={{ height: `${height}px` }}
                      />
                    );
                  })}
                </div>
              </Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  const renderWeekView = () => {
    const weekStart = startOfWeek(currentDate);

    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      return day;
    });

    return (
      <div className='flex-1 flex flex-col'>
        <div className='bg-white border-b sticky top-0 z-20'>
          <div className='grid grid-cols-8 gap-0'>
            <div className='border-r border-b p-2'></div>
            {weekDays.map((day, dayIndex) => {
              const dayHasEvents = events.some((event) => {
                const eventDate = new Date(event.startDate);
                return eventDate.toDateString() === day.toDateString();
              });

              return (
                <div
                  key={day.toDateString()}
                  className={cn(
                    'p-2 text-center flex flex-col items-center relative',
                    dayIndex < 6 && 'border-r',
                  )}
                >
                  <div className='text-[11px] font-medium tracking-wide text-neutral-500 uppercase'>
                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                  </div>
                  <div
                    className={cn(
                      'mt-0.5 grid size-8 place-items-center rounded-full text-base font-semibold text-neutral-900 tabular-nums',
                      day.toDateString() === today.toDateString() &&
                        'bg-purple text-white',
                    )}
                  >
                    {day.getDate()}
                  </div>
                  {dayHasEvents &&
                    day.toDateString() !== today.toDateString() && (
                      <div className='w-1.5 h-1.5 bg-purple rounded-full mt-1'></div>
                    )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div className='grid grid-cols-8 gap-0'>
            {(() => {
              const hours = Array.from({ length: 15 }, (_, i) => i + 6);
              const timeSlots = [];

              for (const hour of hours) {
                for (let minute = 0; minute < 60; minute += 15) {
                  timeSlots.push({ hour, minute });
                }
              }

              return timeSlots.map(({ hour, minute }) => {
                const isHourStart = minute === 0;

                return (
                  <Fragment key={`${hour}-${minute}`}>
                    <div
                      className={cn(
                        'min-h-[15px] border-r pr-2 text-right text-[11px] leading-none text-neutral-400 tabular-nums',
                      )}
                    >
                      {isHourStart && (
                        <>
                          {hour === 0
                            ? '12 AM'
                            : hour <= 12
                              ? `${hour} ${hour === 12 ? 'PM' : 'AM'}`
                              : `${hour - 12} PM`}
                        </>
                      )}
                    </div>

                    {weekDays.map((day, dayIndex) => {
                      const dayEvents = events.filter((event) => {
                        const eventDate = new Date(event.startDate);
                        const eventHour = eventDate.getHours();
                        const eventMinute = eventDate.getMinutes();

                        return (
                          eventDate.toDateString() === day.toDateString() &&
                          eventHour === hour &&
                          eventMinute >= minute &&
                          eventMinute < minute + 15
                        );
                      });

                      const isRightEdge = dayIndex === 6;
                      const slotDateTime = new Date(day);

                      slotDateTime.setHours(hour, minute, 0, 0);

                      const formattedSlot = slotDateTime
                        .toISOString()
                        .replace('.000Z', 'Z');

                      // Check 15 minutes before to cover the full 30-minute availability window
                      const slotDateTime15MinBefore = new Date(day);
                      slotDateTime15MinBefore.setHours(hour, minute - 15, 0, 0);
                      const formattedSlot15MinBefore = slotDateTime15MinBefore
                        .toISOString()
                        .replace('.000Z', 'Z');

                      const now = new Date();
                      const isInPast = slotDateTime < now;
                      // Available if this exact slot OR if a 30-min block started 15 min ago
                      const isAvailableForBooking =
                        availableSlots.includes(formattedSlot) ||
                        (minute % 30 === 15 &&
                          availableSlots.includes(formattedSlot15MinBefore));

                      const isUnavailable = isInPast || !isAvailableForBooking;

                      return (
                        <div
                          key={`${day.toDateString()}-${hour}-${minute}`}
                          className={cn(
                            'relative min-h-[15px] p-1 transition-colors',
                            rule(minute),
                            !isRightEdge && 'border-r border-r-neutral-100',
                            slotState(isUnavailable, dayEvents.length > 0),
                          )}
                          onClick={() => {
                            if (
                              onTimeSlotClick &&
                              dayEvents.length === 0 &&
                              !isUnavailable
                            ) {
                              onTimeSlotClick(slotDateTime);
                            }
                          }}
                        >
                          {dayEvents.map((event) => {
                            const durationMinutes = Math.round(
                              (event.endDate.getTime() -
                                event.startDate.getTime()) /
                                (1000 * 60),
                            );
                            const height = Math.max(
                              Math.round(durationMinutes / 15) * 15,
                              45,
                            );

                            return (
                              <EventChip
                                key={event.id}
                                event={event}
                                onClick={onEventClick}
                                className='absolute right-1 left-1 z-10 w-auto'
                                style={{ height: `${height}px` }}
                              />
                            );
                          })}
                        </div>
                      );
                    })}
                  </Fragment>
                );
              });
            })()}
          </div>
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
        'flex h-full flex-col overflow-y-auto rounded-2xl border border-neutral-200/80 bg-white shadow-xs',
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

      {view === 'day' && renderDayView()}
      {view === 'week' && renderWeekView()}
      {view === 'month' && renderMonthView()}
    </div>
  );
};

export default Calendar;
