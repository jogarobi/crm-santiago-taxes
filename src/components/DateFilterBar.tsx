'use client';

export type DatePreset =
  'all' | 'today' | 'this_week' | 'this_month' | 'custom';

export function getDateRange(
  preset: DatePreset,
  customFrom: string,
  customTo: string,
) {
  const now = new Date();
  if (preset === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    );
    return { dateFrom: start.toISOString(), dateTo: end.toISOString() };
  }
  if (preset === 'this_week') {
    const day = now.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    const monday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + diff,
    );
    const sunday = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + 6,
      23,
      59,
      59,
      999,
    );
    return { dateFrom: monday.toISOString(), dateTo: sunday.toISOString() };
  }
  if (preset === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    );
    return { dateFrom: start.toISOString(), dateTo: end.toISOString() };
  }
  if (preset === 'custom') {
    return {
      dateFrom: customFrom ? new Date(customFrom).toISOString() : undefined,
      dateTo: customTo
        ? new Date(customTo + 'T23:59:59.999').toISOString()
        : undefined,
    };
  }
  return {};
}

export function DateFilterBar({
  preset,
  setPreset,
  customFrom,
  setCustomFrom,
  customTo,
  setCustomTo,
}: {
  preset: DatePreset;
  setPreset: (p: DatePreset) => void;
  customFrom: string;
  setCustomFrom: (v: string) => void;
  customTo: string;
  setCustomTo: (v: string) => void;
}) {
  const labels: Record<DatePreset, string> = {
    all: 'All',
    today: 'Today',
    this_week: 'This Week',
    this_month: 'This Month',
    custom: 'Custom',
  };
  return (
    <div className='flex items-center gap-2'>
      {(
        ['all', 'today', 'this_week', 'this_month', 'custom'] as DatePreset[]
      ).map((p) => (
        <button
          key={p}
          onClick={() => {
            setPreset(p);
            if (p !== 'custom') {
              setCustomFrom('');
              setCustomTo('');
            }
          }}
          className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
            preset === p
              ? 'bg-purple text-white border-purple'
              : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300 hover:text-neutral-900'
          }`}
        >
          {labels[p]}
        </button>
      ))}
      {preset === 'custom' && (
        <>
          <input
            type='date'
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className='text-sm border border-neutral-200 rounded-md px-2 py-1.5 text-neutral-700 focus:outline-none focus:ring-1 focus:ring-purple'
          />
          <span className='text-neutral-400 text-sm'>to</span>
          <input
            type='date'
            value={customTo}
            min={customFrom}
            onChange={(e) => setCustomTo(e.target.value)}
            className='text-sm border border-neutral-200 rounded-md px-2 py-1.5 text-neutral-700 focus:outline-none focus:ring-1 focus:ring-purple'
          />
        </>
      )}
    </div>
  );
}
