const MS_PER_DAY = 86_400_000;

export function buildDateKey(year: number, monthIndex0: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(monthIndex0 + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateKey(date: Date): string {
  return buildDateKey(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getTodayKey(now?: Date): string {
  return formatDateKey(now ?? new Date());
}

export const WEEKDAY_LABELS_KO = ["일", "월", "화", "수", "목", "금", "토"] as const;

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function getFirstDayOfMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0, 1).getDay();
}

export function getWeekdayIndex(
  year: number,
  monthIndex0: number,
  day: number
): number {
  return new Date(year, monthIndex0, day).getDay();
}

export function getWeekdayLabelKo(
  year: number,
  monthIndex0: number,
  day: number
): string {
  return WEEKDAY_LABELS_KO[getWeekdayIndex(year, monthIndex0, day)] ?? "";
}

export interface CalendarGridCell {
  dateKey: string;
  year: number;
  monthIndex0: number;
  day: number;
  weekday: number; // 0 (Sun) .. 6 (Sat)
  isCurrentMonth: boolean;
  monthOffset: -1 | 0 | 1;
}

export function buildCalendarMonthGrid(
  year: number,
  monthIndex0: number
): CalendarGridCell[] {
  const firstWeekday = getFirstDayOfMonth(year, monthIndex0);
  const daysInMonth = getDaysInMonth(year, monthIndex0);

  const prevYear = monthIndex0 === 0 ? year - 1 : year;
  const prevMonth0 = monthIndex0 === 0 ? 11 : monthIndex0 - 1;
  const daysInPrevMonth = getDaysInMonth(prevYear, prevMonth0);

  const nextYear = monthIndex0 === 11 ? year + 1 : year;
  const nextMonth0 = monthIndex0 === 11 ? 0 : monthIndex0 + 1;

  const cells: CalendarGridCell[] = [];

  // Leading days from the previous month to align day 1 with its weekday column
  for (let i = firstWeekday - 1; i >= 0; i -= 1) {
    const day = daysInPrevMonth - i;
    cells.push({
      dateKey: buildDateKey(prevYear, prevMonth0, day),
      year: prevYear,
      monthIndex0: prevMonth0,
      day,
      weekday: cells.length % 7,
      isCurrentMonth: false,
      monthOffset: -1,
    });
  }

  // Days in the target month
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      dateKey: buildDateKey(year, monthIndex0, day),
      year,
      monthIndex0,
      day,
      weekday: cells.length % 7,
      isCurrentMonth: true,
      monthOffset: 0,
    });
  }

  // Trailing days from the next month to complete the final week row
  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const trailingCount = 7 - remainder;
    for (let day = 1; day <= trailingCount; day += 1) {
      cells.push({
        dateKey: buildDateKey(nextYear, nextMonth0, day),
        year: nextYear,
        monthIndex0: nextMonth0,
        day,
        weekday: cells.length % 7,
        isCurrentMonth: false,
        monthOffset: 1,
      });
    }
  }

  return cells;
}

export function isFutureDateKey(dateKey: string, todayKey?: string): boolean {
  return dateKey > (todayKey ?? getTodayKey());
}

function parseDateKeyToDayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const monthIndex0 = Number(match[2]) - 1;
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, monthIndex0, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== monthIndex0 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(utcMs / MS_PER_DAY);
}

export function calculateStreaks(
  workouts: Record<string, { completed: boolean }>,
  todayKey?: string
): { currentStreak: number; bestStreak: number; totalCompleted: number } {
  const completedDaySet = new Set<number>();
  let nonStandardCompletedCount = 0;

  for (const [dateKey, entry] of Object.entries(workouts ?? {})) {
    if (!entry?.completed) {
      continue;
    }
    const dayNumber = parseDateKeyToDayNumber(dateKey);
    if (dayNumber !== null) {
      completedDaySet.add(dayNumber);
    } else {
      nonStandardCompletedCount += 1;
    }
  }

  const totalCompleted = completedDaySet.size + nonStandardCompletedCount;
  if (completedDaySet.size === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      totalCompleted,
    };
  }

  const resolvedTodayKey = todayKey ?? getTodayKey();
  const todayDayNumber =
    parseDateKeyToDayNumber(resolvedTodayKey) ??
    parseDateKeyToDayNumber(getTodayKey());

  let currentStreak = 0;
  if (todayDayNumber !== null) {
    let cursor: number | null = null;
    if (completedDaySet.has(todayDayNumber)) {
      cursor = todayDayNumber;
    } else if (completedDaySet.has(todayDayNumber - 1)) {
      cursor = todayDayNumber - 1;
    }

    while (cursor !== null && completedDaySet.has(cursor)) {
      currentStreak += 1;
      cursor -= 1;
    }
  }

  const sortedDays = Array.from(completedDaySet).sort((a, b) => a - b);
  let bestStreak = 0;
  let activeRun = 0;
  let prevDay: number | null = null;

  for (const dayNumber of sortedDays) {
    if (prevDay !== null && dayNumber === prevDay + 1) {
      activeRun += 1;
    } else {
      activeRun = 1;
    }
    if (activeRun > bestStreak) {
      bestStreak = activeRun;
    }
    prevDay = dayNumber;
  }

  return {
    currentStreak,
    bestStreak,
    totalCompleted,
  };
}

export function getMonthCompletedCount(
  workouts: Record<string, { completed: boolean }>,
  year: number,
  monthIndex0: number
): number {
  const prefix = `${String(year).padStart(4, "0")}-${String(monthIndex0 + 1).padStart(2, "0")}-`;
  const daysInMonth = getDaysInMonth(year, monthIndex0);
  let completedCount = 0;

  for (const [dateKey, entry] of Object.entries(workouts ?? {})) {
    if (!entry?.completed || dateKey.length !== 10 || !dateKey.startsWith(prefix)) {
      continue;
    }
    const day = Number(dateKey.slice(8, 10));
    if (Number.isInteger(day) && day >= 1 && day <= daysInMonth) {
      completedCount += 1;
    }
  }

  return completedCount;
}
