// Regression tests for the pure booking rules in availability.js (no page needed).
// Fixture used everywhere: now = 09:00 (540), one booking 10:00-11:00 (600-660), room not blocked
// unless a test says so. Times are integer minutes after midnight.
import { describe, it, expect } from 'vitest';
import {
  NOW,
  parseTime,
  formatTime,
  overlaps,
  validateInterval,
  checkAvailability,
} from '../availability.js';

// Fixtures are deep-frozen: availability.js is an ES module (strict mode), so any attempt to
// change the room or a booking would throw a TypeError and fail the test (AC5).
function deepFreeze(value) {
  Object.values(value).forEach((v) => {
    if (typeof v === 'object' && v !== null) deepFreeze(v);
  });
  return Object.freeze(value);
}
const makeRoom = (overrides = {}) =>
  deepFreeze({ id: 'R101', name: 'Aral Seminar Room', blocked: false, bookings: [{ start: 600, end: 660 }], ...overrides });

describe('fixture', () => {
  it('current time is fixed at 09:00 (540 minutes)', () => {
    expect(NOW).toBe(540);
  });
});

describe('AC1 - reject start >= end, times outside the day, and requests not after now', () => {
  // AC1: "start must be after now (09:00)" -> a start equal to or before 540 is Unavailable.
  it.each([
    ['starts exactly now (09:00-09:30)', 540, 570],
    ['starts before now (08:00-09:30)', 480, 570],
  ])('past time: %s -> Unavailable (code "past")', (_what, start, end) => {
    const r = checkAvailability(start, end, makeRoom());
    expect(r.available).toBe(false);
    expect(r.code).toBe('past');
    expect(r.reason).toBe('Start time must be after the current time (09:00).');
  });

  // AC1: the boundary is strict - one minute after now is the earliest allowed start.
  it('starts one minute after now (09:01-10:00) -> Available (only touches the 10:00 booking)', () => {
    expect(checkAvailability(541, 600, makeRoom())).toEqual({ available: true, code: 'ok', reason: null });
  });

  // AC1: start >= end is rejected, both for reversed and for zero-length intervals.
  it.each([
    ['reversed interval (12:30-12:00)', 750, 720],
    ['zero duration (12:00-12:00)', 720, 720],
  ])('%s -> Unavailable (code "reversed")', (_what, start, end) => {
    const r = checkAvailability(start, end, makeRoom());
    expect(r.available).toBe(false);
    expect(r.code).toBe('reversed');
    expect(r.reason).toBe('End time must be after start time.');
  });

  // AC1: 0 <= start < end <= 1440 -> an end after 24:00 is rejected, an end at exactly 24:00 is allowed.
  it('ends after 24:00 (23:00-24:01) -> Unavailable (code "after-midnight")', () => {
    const r = checkAvailability(1380, 1441, makeRoom());
    expect(r).toEqual({
      available: false,
      code: 'after-midnight',
      reason: 'The booking must end by 24:00 on the same day.',
    });
  });
  it('ends exactly at 24:00 (23:00-24:00) -> Available', () => {
    expect(checkAvailability(1380, 1440, makeRoom()).available).toBe(true);
  });
});

describe('AC2 - reject durations longer than 120 minutes (exactly 120 is allowed)', () => {
  it('121 minutes (12:00-14:01) -> Unavailable (code "too-long", reports the entered length)', () => {
    const r = checkAvailability(720, 841, makeRoom());
    expect(r.available).toBe(false);
    expect(r.code).toBe('too-long');
    expect(r.reason).toBe('A booking can last at most 120 minutes (you entered 121).');
  });
  it('exactly 120 minutes (12:00-14:00) -> Available', () => {
    expect(checkAvailability(720, 840, makeRoom())).toEqual({ available: true, code: 'ok', reason: null });
  });
});

describe('AC3 - reject every request when the room is blocked', () => {
  const blocked = makeRoom({ blocked: true });

  it('a request that would be Available on a free room (11:00-12:00) -> Unavailable (code "blocked")', () => {
    expect(checkAvailability(660, 720, makeRoom()).available).toBe(true); // control: same request, room not blocked
    const r = checkAvailability(660, 720, blocked);
    expect(r).toEqual({
      available: false,
      code: 'blocked',
      reason: 'This room is blocked and cannot be booked.',
    });
  });
  it('blocked wins over a range error (12:30-12:00) - same order as the page', () => {
    expect(checkAvailability(750, 720, blocked).code).toBe('blocked');
  });
  it('blocked wins over a past start (09:00-09:30)', () => {
    expect(checkAvailability(540, 570, blocked).code).toBe('blocked');
  });
});

describe('AC4 - reject overlaps; bookings that only touch at endpoints are allowed', () => {
  // Existing booking 10:00-11:00 (600-660).
  it.each([
    ['partial overlap (10:30-11:30)', 630, 690],
    ['contains the booking (09:30-11:30)', 570, 690],
    ['inside the booking (10:15-10:45)', 615, 645],
    ['identical interval (10:00-11:00)', 600, 660],
  ])('%s -> Unavailable (code "overlap", names the existing booking)', (_what, start, end) => {
    const r = checkAvailability(start, end, makeRoom());
    expect(r.available).toBe(false);
    expect(r.code).toBe('overlap');
    expect(r.reason).toBe('Overlaps an existing booking (10:00-11:00).');
  });

  it.each([
    ['touches the end of the booking (11:00-12:00)', 660, 720],
    ['touches the start of the booking (09:30-10:00)', 570, 600],
  ])('touching endpoints: %s -> Available', (_what, start, end) => {
    expect(checkAvailability(start, end, makeRoom())).toEqual({ available: true, code: 'ok', reason: null });
  });

  it('overlaps() treats a shared endpoint as no overlap and a shared minute as overlap', () => {
    expect(overlaps(600, 660, 660, 720)).toBe(false);
    expect(overlaps(570, 600, 600, 660)).toBe(false);
    expect(overlaps(600, 660, 659, 720)).toBe(true);
  });

  it('every booking is checked, not only the first one', () => {
    const room = makeRoom({ bookings: [{ start: 600, end: 660 }, { start: 780, end: 840 }] });
    expect(checkAvailability(790, 830, room).code).toBe('overlap');
    expect(checkAvailability(660, 780, room).available).toBe(true); // fits exactly between the two
  });
});

describe('AC5 - Available / Unavailable only; the booking data is never changed', () => {
  it('room and bookings are identical after an Available and an Unavailable check', () => {
    const room = makeRoom();
    const before = JSON.stringify(room);

    const free = checkAvailability(660, 720, room); // Available
    const clash = checkAvailability(630, 690, room); // Unavailable (overlap)
    const tooLong = checkAvailability(720, 841, room); // Unavailable (duration)

    expect([free.available, clash.available, tooLong.available]).toEqual([true, false, false]);
    expect(JSON.stringify(room)).toBe(before);
    expect(room.bookings).toEqual([{ start: 600, end: 660 }]);
    expect(room.blocked).toBe(false);
  });

  it('a successful check does not create a booking (list length stays 1, repeated check gives the same answer)', () => {
    const room = makeRoom();
    expect(checkAvailability(660, 720, room).available).toBe(true);
    expect(room.bookings).toHaveLength(1);
    expect(checkAvailability(660, 720, room).available).toBe(true); // would be Unavailable if the first call had saved a booking
  });

  it('the decision is a plain value: { available, code, reason }', () => {
    expect(Object.keys(checkAvailability(660, 720, makeRoom())).sort()).toEqual(['available', 'code', 'reason']);
  });
});

describe('AC6 support - live hints and formats used by the page', () => {
  it('validateInterval() returns null for a valid interval and the engine\'s own reasons otherwise (the page text for too-long is built in decision.js)', () => {
    expect(validateInterval(660, 720)).toBeNull();
    expect(validateInterval(750, 720).reason).toBe('End time must be after start time.');
    expect(validateInterval(540, 570).reason).toBe('Start time must be after the current time (09:00).');
    expect(validateInterval(720, 841).reason).toBe('A booking can last at most 120 minutes (you entered 121).');
  });

  it('parseTime() accepts HH:MM and rejects anything else (page then asks for HH:MM)', () => {
    expect(parseTime('14:30')).toBe(870);
    expect(parseTime('9:05')).toBe(545);
    expect(parseTime('24:00')).toBe(1440);
    ['', 'abc', '12:60', '12:5', '1230'].forEach((bad) => expect(parseTime(bad)).toBeNull());
  });

  it('formatTime() pads to HH:MM', () => {
    expect(formatTime(545)).toBe('09:05');
    expect(formatTime(600)).toBe('10:00');
    expect(formatTime(1440)).toBe('24:00');
  });
});
