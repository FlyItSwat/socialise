import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Play } from 'lucide-react';
import type { Plan } from '../shared/types';

interface UpcomingCalendarProps {
  plans: Plan[];
  onStartPlan: (plan: Plan) => void;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export const UpcomingCalendar: React.FC<UpcomingCalendarProps> = ({ plans, onStartPlan }) => {
  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const activePlans = useMemo(
    () =>
      plans
        .filter((p) => p.status !== 'cancelled')
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)),
    [plans]
  );

  const nextUpcomingKey = useMemo(() => {
    const future = activePlans.find((p) => p.status !== 'completed' && p.date >= todayKey);
    return future?.date || todayKey;
  }, [activePlans, todayKey]);

  const [selectedKey, setSelectedKey] = useState<string>(nextUpcomingKey);
  const [viewYear, setViewYear] = useState<number>(() => {
    const [y] = nextUpcomingKey.split('-').map(Number);
    return y || today.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    const [, m] = nextUpcomingKey.split('-').map(Number);
    return m ? m - 1 : today.getMonth();
  });

  const plansByDate = useMemo(() => {
    const map = new Map<string, Plan[]>();
    for (const plan of activePlans) {
      const list = map.get(plan.date) || [];
      list.push(plan);
      map.set(plan.date, list);
    }
    return map;
  }, [activePlans]);

  const upcomingList = useMemo(
    () => activePlans.filter((p) => p.status !== 'completed' && p.date >= todayKey).slice(0, 3),
    [activePlans, todayKey]
  );

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const isCurrentMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToDate = (dateKey: string) => {
    const [y, m] = dateKey.split('-').map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setSelectedKey(dateKey);
  };

  const selectedPlans = plansByDate.get(selectedKey) || [];

  return (
    <section aria-label="Upcoming plans calendar" className="space-y-4 pt-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[#1F6E52]" />
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1C1B18] tracking-tight">
            Upcoming
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={() => jumpToDate(todayKey)}
              className="rounded-full glass-pill px-3 py-1 text-xs font-semibold text-[#1F6E52] mr-1"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-full glass-pill text-[#4F4C45] hover:text-[#1C1B18]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[116px] text-center text-xs sm:text-sm font-bold text-[#1C1B18]">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-full glass-pill text-[#4F4C45] hover:text-[#1C1B18]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="card-soft rounded-[2rem] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Month Grid */}
        <div className="lg:col-span-7 p-5 sm:p-7">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEKDAYS.map((day, idx) => (
              <div
                key={`${day}-${idx}`}
                className="text-center text-[11px] font-bold text-[#7B776D] py-1"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="h-10 sm:h-11" aria-hidden="true" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateKey = toDateKey(viewYear, viewMonth, day);
              const dayPlans = plansByDate.get(dateKey) || [];
              const hasUpcoming = dayPlans.some((p) => p.status !== 'completed');
              const hasCompleted = dayPlans.some((p) => p.status === 'completed');
              const isSelected = dateKey === selectedKey;
              const isToday = dateKey === todayKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedKey(dateKey)}
                  aria-label={`${formatShortDate(dateKey)}${
                    dayPlans.length > 0 ? `, ${dayPlans.length} plan` : ''
                  }`}
                  className={`relative h-10 sm:h-11 rounded-2xl flex flex-col items-center justify-center text-xs sm:text-sm font-semibold tabular-nums transition-all ${
                    isSelected
                      ? 'bg-[#1C1B18] text-white shadow-[0_8px_20px_rgba(28,27,24,0.18)]'
                      : isToday
                        ? 'bg-white/90 text-[#E85D3F] ring-1 ring-[#E85D3F]/45'
                        : 'text-[#1C1B18] hover:bg-white/75'
                  }`}
                >
                  <span>{day}</span>
                  {dayPlans.length > 0 && (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {hasUpcoming && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-[#FF8A70]' : 'bg-[#E85D3F]'
                          }`}
                        />
                      )}
                      {hasCompleted && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-[#7CE0B9]' : 'bg-[#1F6E52]'
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details */}
        <div className="lg:col-span-5 p-5 sm:p-7 border-t lg:border-t-0 lg:border-l border-white/60 bg-white/30 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1F6E52]">
              {formatShortDate(selectedKey)}
            </p>

            {selectedPlans.length > 0 ? (
              <div className="space-y-2.5">
                {selectedPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="rounded-2xl bg-white/80 border border-white/90 p-4 space-y-3 shadow-[0_4px_14px_rgba(28,27,24,0.03)]"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[#1C1B18] leading-snug">
                        {plan.title}
                      </p>
                      <p className="text-xs text-[#5C5951] flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#E85D3F]" />
                          {plan.neighbourhood}
                        </span>
                        {plan.time && <span className="tabular-nums">· {plan.time}</span>}
                      </p>
                    </div>

                    {plan.status !== 'completed' ? (
                      <button
                        type="button"
                        onClick={() => onStartPlan(plan)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1F6E52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175841] transition-colors"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        Start
                      </button>
                    ) : (
                      <span className="inline-block rounded-full bg-[#E9F4EF] px-3 py-1 text-[11px] font-semibold text-[#1F6E52]">
                        Done
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#66635B] py-4">Free day</p>
            )}
          </div>

          {selectedPlans.length === 0 && upcomingList.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/55">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7B776D]">
                Next up
              </p>
              <div className="space-y-1.5">
                {upcomingList.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => jumpToDate(plan.date)}
                    className="w-full flex items-center justify-between gap-2 rounded-xl bg-white/65 hover:bg-white px-3 py-2 text-left transition-colors"
                  >
                    <span className="text-xs font-semibold text-[#1C1B18] truncate">
                      {plan.title}
                    </span>
                    <span className="text-[11px] font-medium text-[#1F6E52] shrink-0 tabular-nums">
                      {formatShortDate(plan.date)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
