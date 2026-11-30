// "Today" in the canteen's time zone. Online servers run on UTC, so the
// owner's Today tab would start the day at 5:30 am in India without TZ_OFFSET_MIN.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offsetMinutes, startOfDay } from '../server/time.js';

function withOffset(value, run) {
  const before = process.env.TZ_OFFSET_MIN;
  if (value === undefined) delete process.env.TZ_OFFSET_MIN;
  else process.env.TZ_OFFSET_MIN = value;
  try { run(); } finally {
    if (before === undefined) delete process.env.TZ_OFFSET_MIN;
    else process.env.TZ_OFFSET_MIN = before;
  }
}

test('with India time set, the day starts at midnight India time', () => {
  withOffset('330', () => {
    assert.equal(offsetMinutes(), 330);
    // 3:30 pm in India on 30 November is 10:00 UTC.
    assert.equal(startOfDay(Date.parse('2026-11-30T10:00:00Z')), Date.parse('2026-11-29T18:30:00Z'));
    // 1:30 am in India on 1 December is still 30 November in UTC, but a new day in India.
    assert.equal(startOfDay(Date.parse('2026-11-30T20:00:00Z')), Date.parse('2026-11-30T18:30:00Z'));
  });
});

test('at exactly midnight the new day has begun', () => {
  withOffset('330', () => {
    const midnight = Date.parse('2026-11-30T18:30:00Z');
    assert.equal(startOfDay(midnight), midnight);
    assert.equal(startOfDay(midnight - 1), midnight - 24 * 60 * 60 * 1000);
  });
});

test('without the setting, this computer\'s own time zone is used', () => {
  withOffset(undefined, () => {
    const now = Date.parse('2026-11-30T10:00:00Z');
    assert.equal(offsetMinutes(now), -new Date(now).getTimezoneOffset());
    assert.equal(startOfDay(now), new Date(now).setHours(0, 0, 0, 0));
  });
});
