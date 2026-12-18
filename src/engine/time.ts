import type { BucketWindow } from '../catalog/lanes.ts';

export type WorkCalendar = {
  readonly days: readonly number[];
  readonly startHour: number;
  readonly endHour: number;
  readonly utcOffsetMinutes: number;
};

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const startOfUtcDay = (at: number): number => Math.floor(at / DAY) * DAY;

const clockMs = (text: string): number => {
  const [hours = 0, minutes = 0] = text.split(':').map(Number);
  return hours * HOUR + minutes * MINUTE;
};

export const workHoursBetween = (calendar: WorkCalendar, from: number, to: number): number => {
  if (to <= from) return 0;
  const offset = calendar.utcOffsetMinutes * MINUTE;
  const localFrom = from + offset;
  const localTo = to + offset;
  let total = 0;
  for (let day = startOfUtcDay(localFrom); day < localTo; day += DAY) {
    if (!calendar.days.includes(new Date(day).getUTCDay())) continue;
    const open = Math.max(localFrom, day + calendar.startHour * HOUR);
    const close = Math.min(localTo, day + calendar.endHour * HOUR);
    total += Math.max(0, close - open);
  }
  return total / HOUR;
};

export const nextReset = (window: BucketWindow, now: number): number => {
  switch (window.kind) {
    case 'minute':
      return now + MINUTE;
    case 'rolling':
      return now + window.hours * HOUR;
    case 'daily': {
      const today = startOfUtcDay(now) + clockMs(window.resetUtc);
      return today > now ? today : today + DAY;
    }
    case 'weekly': {
      const today = startOfUtcDay(now) + clockMs(window.resetUtc);
      const ahead = (window.weekday - new Date(now).getUTCDay() + 7) % 7;
      const candidate = today + ahead * DAY;
      return candidate > now ? candidate : candidate + 7 * DAY;
    }
    case 'monthly': {
      const date = new Date(now);
      return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
    }
  }
};

export const windowStart = (window: BucketWindow, now: number): number => {
  switch (window.kind) {
    case 'minute':
      return now - MINUTE;
    case 'rolling':
      return now - window.hours * HOUR;
    case 'daily':
      return nextReset(window, now) - DAY;
    case 'weekly':
      return nextReset(window, now) - 7 * DAY;
    case 'monthly': {
      const date = new Date(now);
      return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
    }
  }
};
