import { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, ChevronLeft, ChevronRight, Loader2, RefreshCw, X } from 'lucide-react';
import {
  getBranchManagerBranchHolidays,
  getCashierBranchHolidays,
} from '../../services/branchCashDayApiService';

function getHolidayList(response) {
  let value = response;
  while (value && !Array.isArray(value) && typeof value === 'object') {
    if (Array.isArray(value.holidays)) return value.holidays;
    if (Array.isArray(value.items)) return value.items;
    if (Array.isArray(value.results)) return value.results;
    value = value.data;
  }
  if (Array.isArray(value)) return value;
  throw new Error('The branch holidays API returned an unexpected response.');
}

function getHolidayDate(holiday) {
  return String(holiday?.business_date || holiday?.holiday_date || holiday?.date || '').slice(0, 10);
}

function getHolidayReason(holiday) {
  const reason = String(holiday?.reason || holiday?.holiday_reason || '').trim();
  return /^sunday weekly holiday \(automatic\)$/i.test(reason)
    ? 'Sunday weekly holiday'
    : reason;
}

function formatHolidayDate(value) {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getTodayISO() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function getLocalISODate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function BranchCashDayHolidayCalendar({ audience = 'cashier' }) {
  const isBranchManager = audience === 'branch_manager';
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [todayDate, setTodayDate] = useState(getTodayISO);
  const [selectedHoliday, setSelectedHoliday] = useState(null);

  useEffect(() => {
    let active = true;
    const loadHolidays = async () => {
      try {
        const response = await (isBranchManager
          ? getBranchManagerBranchHolidays()
          : getCashierBranchHolidays());
        if (active) {
          setHolidays(getHolidayList(response));
          setError('');
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Unable to load branch holidays.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadHolidays();
    return () => {
      active = false;
    };
  }, [isBranchManager]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const currentDate = getTodayISO();
      if (currentDate === todayDate) return;
      setTodayDate(currentDate);
      const current = new Date(`${currentDate}T00:00:00`);
      setCalendarMonth((month) => (
        month.getFullYear() === current.getFullYear() && month.getMonth() === current.getMonth()
          ? month
          : new Date(current.getFullYear(), current.getMonth(), 1)
      ));
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [todayDate]);

  const refreshHolidays = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await (isBranchManager
        ? getBranchManagerBranchHolidays()
        : getCashierBranchHolidays());
      setHolidays(getHolidayList(response));
    } catch (loadError) {
      setError(loadError.message || 'Unable to load branch holidays.');
    } finally {
      setLoading(false);
    }
  };

  const firstWeekday = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay();
  const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const holidaysByDate = new Map(holidays.map((holiday) => [getHolidayDate(holiday), holiday]));
  const calendarCells = Array.from({ length: cellCount }, (_, index) => {
    const day = index - firstWeekday + 1;
    if (day < 1 || day > daysInMonth) return null;
    const date = getLocalISODate(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
    const isSunday = new Date(`${date}T00:00:00`).getDay() === 0;
    const holiday = holidaysByDate.get(date) || (isSunday ? { date, reason: 'Sunday weekly holiday' } : null);
    return { day, date, holiday, isSunday };
  });
  const monthHolidays = holidays.filter((holiday) => {
    const date = getHolidayDate(holiday);
    return date.startsWith(`${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}`);
  });
  const monthHasHolidays = calendarCells.some((cell) => cell?.holiday);
  const roleLabel = isBranchManager ? 'Branch Manager' : 'Cashier';

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 rounded-3xl border border-teal-200/70 bg-gradient-to-r from-[#e3faf5] to-[#d4f6ef] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-teal-800">{roleLabel}</p>
          <h1 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">Branch Holiday Calendar</h1>
          <p className="mt-2 text-sm text-slate-600">View scheduled holidays for your branch.</p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-3 self-start rounded-2xl border border-white/80 bg-white/70 px-4 py-3 sm:self-center">
          <CalendarDays className="h-5 w-5 text-teal-700" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Today's Date</p>
            <p className="text-sm font-bold text-slate-900">{formatHolidayDate(todayDate)}</p>
          </div>
        </div>
      </header>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <CalendarDays className="h-4 w-4" />
            </span>
            Branch Holiday Calendar
          </h2>
          <button
            type="button"
            onClick={() => void refreshHolidays()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedHoliday(null);
              setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1));
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50"
          >
            <ChevronLeft className="h-4 w-4" /> Previous Month
          </button>
          <h3 className="text-lg font-black text-slate-900">
            {calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </h3>
          <button
            type="button"
            onClick={() => {
              setSelectedHoliday(null);
              setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1));
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50"
          >
            Next Month <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => void refreshHolidays()} className="font-bold underline">Retry</button>
          </div>
        )}
        {loading && (
          <p className="flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />Loading branch holidays...
          </p>
        )}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="grid" aria-label="Branch holiday calendar">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((weekday) => (
            <div key={weekday} role="columnheader" className="py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-500">
              {weekday}
            </div>
          ))}
          {calendarCells.map((cell, index) => {
            if (!cell) return <div key={`empty-${index}`} aria-hidden="true" />;
            const reason = getHolidayReason(cell.holiday)
              || (cell.isSunday ? 'Sunday weekly holiday' : '');
            const classes = [
              'flex min-h-24 w-full flex-col items-start rounded-xl border p-2 text-left transition sm:min-h-28',
              cell.holiday
                ? 'border-red-200 bg-red-50 text-red-900 hover:border-red-400'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900',
              cell.date === todayDate && 'ring-2 ring-teal-500 ring-offset-1',
              !cell.holiday && 'cursor-default',
            ].filter(Boolean).join(' ');
            return (
              <button
                key={cell.date}
                type="button"
                role="gridcell"
                disabled={!cell.holiday || loading || Boolean(error)}
                title={reason || (cell.holiday ? 'View holiday details' : 'Working day')}
                aria-label={`${formatHolidayDate(cell.date)}${cell.holiday ? `, holiday: ${reason || 'marked'}` : ', working day'}`}
                onClick={() => setSelectedHoliday(cell.holiday)}
                className={classes}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  <span className="text-sm font-bold">{cell.day}</span>
                  {cell.date === todayDate && <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[9px] font-bold text-teal-800">Today</span>}
                </span>
                {cell.holiday ? (
                  <>
                    <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-red-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-600" /> Holiday
                    </span>
                    {reason && <span className="mt-0.5 line-clamp-2 text-[10px] text-red-800">{reason}</span>}
                  </>
                ) : (
                  <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> Working Day
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!loading && !error && monthHolidays.length === 0 && !monthHasHolidays && (
          <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-sm text-slate-500">
            No holidays are marked for this month.
          </p>
        )}
        <p className="text-xs text-slate-500">Select a marked date to view its holiday reason.</p>
        {selectedHoliday && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4">
            <div>
              <p className="text-sm font-bold text-teal-900">Holiday · {formatHolidayDate(getHolidayDate(selectedHoliday))}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                {getHolidayReason(selectedHoliday) || 'No reason provided.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedHoliday(null)}
              aria-label="Close holiday details"
              className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
