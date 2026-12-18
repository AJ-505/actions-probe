import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as fc from 'fast-check';
import {
  DAY,
  HOUR,
  nextReset,
  windowStart,
  workHoursBetween,
  type WorkCalendar,
} from '../../src/engine/time.ts';

const OFFICE: WorkCalendar = {
  days: [1, 2, 3, 4, 5],
  startHour: 9,
  endHour: 17,
  utcOffsetMinutes: 0,
};
const MONDAY = Date.UTC(2026, 11, 14);

test('a-full-work-week-is-forty-hours', () => {
  assert.equal(workHoursBetween(OFFICE, MONDAY, MONDAY + 7 * DAY), 40);
  assert.equal(workHoursBetween(OFFICE, MONDAY + 9 * HOUR, MONDAY + 7 * DAY), 40);
});

test('weekend-and-night-hours-do-not-count', () => {
  assert.equal(workHoursBetween(OFFICE, MONDAY + 17 * HOUR, MONDAY + DAY + 9 * HOUR), 0);
  assert.equal(workHoursBetween(OFFICE, MONDAY + 5 * DAY, MONDAY + 7 * DAY), 0);
});

test('a-utc-offset-moves-the-work-day', () => {
  const lagos: WorkCalendar = { ...OFFICE, utcOffsetMinutes: 60 };
  assert.equal(workHoursBetween(lagos, MONDAY + 8 * HOUR, MONDAY + 9 * HOUR), 1);
  assert.equal(workHoursBetween(OFFICE, MONDAY + 8 * HOUR, MONDAY + 9 * HOUR), 0);
});

test('work-hours-add-up-across-any-split-point', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 14 * 24 * 60 }),
      fc.integer({ min: 0, max: 14 * 24 * 60 }),
      fc.integer({ min: 0, max: 14 * 24 * 60 }),
      (first, second, third) => {
        const [a, b, c] = [first, second, third]
          .toSorted((left, right) => left - right)
          .map((minutes) => MONDAY + minutes * 60_000);
        const whole = workHoursBetween(OFFICE, a ?? 0, c ?? 0);
        const split =
          workHoursBetween(OFFICE, a ?? 0, b ?? 0) + workHoursBetween(OFFICE, b ?? 0, c ?? 0);
        assert.ok(Math.abs(whole - split) < 1e-9);
      },
    ),
  );
});

test('daily-reset-is-the-next-clock-time-after-now', () => {
  const window = { kind: 'daily', resetUtc: '00:50' } as const;
  assert.equal(nextReset(window, MONDAY + 9 * HOUR), MONDAY + DAY + 50 * 60_000);
  assert.equal(nextReset(window, MONDAY), MONDAY + 50 * 60_000);
});

test('weekly-reset-lands-on-the-weekday', () => {
  const window = { kind: 'weekly', resetUtc: '00:00', weekday: 1 } as const;
  assert.equal(nextReset(window, MONDAY), MONDAY + 7 * DAY);
  assert.equal(nextReset(window, MONDAY + 3 * DAY), MONDAY + 7 * DAY);
});

test('monthly-reset-is-the-first-of-next-month', () => {
  assert.equal(nextReset({ kind: 'monthly' }, MONDAY), Date.UTC(2027, 0, 1));
  assert.equal(windowStart({ kind: 'monthly' }, MONDAY), Date.UTC(2026, 11, 1));
});

test('now-is-always-inside-its-own-window', () => {
  const windows = [
    { kind: 'minute' },
    { kind: 'daily', resetUtc: '08:00' },
    { kind: 'weekly', resetUtc: '00:00', weekday: 3 },
    { kind: 'rolling', hours: 5 },
    { kind: 'monthly' },
  ] as const;
  fc.assert(
    fc.property(
      fc.constantFrom(...windows),
      fc.integer({ min: 0, max: 400 * 24 * 60 }),
      (window, minutes) => {
        const now = MONDAY + minutes * 60_000;
        assert.ok(windowStart(window, now) <= now);
        assert.ok(nextReset(window, now) > now);
      },
    ),
  );
});
