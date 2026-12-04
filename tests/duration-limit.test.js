// Regression tests for the duration limit (AC2): boundary 120 / 121 / 122, the message of issue #1, the decision, bookings untouched.
// Written BEFORE the implementation (issue #2): it must fail first, then pass after issue #1 is fixed.
import { describe, it, expect } from 'vitest';
import { decide } from '../decision.js';

function deepFreeze(value) {
  Object.values(value).forEach((v) => typeof v === 'object' && v !== null && deepFreeze(v));
  return Object.freeze(value);
}
// the fixed fictional room: one booking 10:00-11:00 (a frozen object: any change of the bookings would throw)
const room = () => deepFreeze({ id: 'R101', name: 'Aral Seminar Room', bookings: [{ start: 600, end: 660 }] });
const ask = (start, duration, blocked = false) => decide({ start, duration, blocked }, room());

const MESSAGE_121 = 'A booking can last at most 120 minutes. You entered 121 minutes (1 minute too long). Enter 120 minutes or less.';

describe('duration limit: 120 is allowed, 121 is too long (AC2)', () => {
  it('120 minutes is accepted when the room is free (unchanged)', () => {
    const r = ask('12:00', '120');
    expect(r).toMatchObject({ available: true, code: 'OK', kind: 'Available' });
    expect(r.message).toBe('Aral Seminar Room is free from 12:00 to 14:00 (120 minutes).');
  });

  it('121 minutes: same decision as before (DURATION_TOO_LONG, not available, "Check your input")', () => {
    expect(ask('12:00', '121')).toMatchObject({ available: false, code: 'DURATION_TOO_LONG', kind: 'Check your input' });
  });

  it('121 minutes: the new message names the limit, the entered value with its unit, the excess and the action', () => {
    expect(ask('12:00', '121').message).toBe(MESSAGE_121);
  });

  it('the message always carries the four facts (limit, unit, excess, action)', () => {
    for (const d of [121, 122, 150, 300]) {
      const m = ask('12:00', String(d)).message; // start after 09:00 and the end before 24:00, otherwise another rule answers first
      const over = d - 120;
      expect(m, String(d)).toContain('at most 120 minutes');
      expect(m, String(d)).toContain(`You entered ${d} minutes`);
      // the whole phrase with the bracket: a bare `${over} minute` is already inside "121 minutes" / "122 minutes" (review finding R2)
      expect(m, String(d)).toContain(`(${over} minute${over === 1 ? '' : 's'} too long)`);
      expect(m, String(d)).toContain('Enter 120 minutes or less.');
    }
  });

  it('plural form: 122 -> "2 minutes too long", 150 -> "30 minutes too long"', () => {
    expect(ask('12:00', '122').message).toContain('(2 minutes too long)');
    expect(ask('09:30', '150').message).toContain('(30 minutes too long)');
  });

  it('plural form also for 11, 21 and 31 minutes over (only exactly 1 is singular)', () => {
    expect(ask('12:00', '131').message).toContain('(11 minutes too long)');
    expect(ask('12:00', '141').message).toContain('(21 minutes too long)');
    expect(ask('12:00', '151').message).toContain('(31 minutes too long)');
  });

  it('singular form only for exactly one minute over', () => {
    expect(ask('12:00', '121').message).toContain('(1 minute too long)');
    expect(ask('12:00', '121').message).not.toContain('(1 minutes'); // not '1 minutes': that is a substring of '121 minutes'
  });

  it('the message is built from the parsed number, not from the typed text (spaces, leading zeros)', () => {
    expect(ask('12:00', ' 0121 ').message).toBe(MESSAGE_121);
    expect(ask('12:00', '00121').message).toBe(MESSAGE_121);
  });

  it('every duration that can reach this rule (121..899) gives one sentence made only of letters, digits and . ( )', () => {
    // 09:01 + 899 = 24:00: the longest request for which no other rule answers first (900 and more -> AFTER_MIDNIGHT)
    for (let d = 121; d <= 899; d++) {
      const r = ask('09:01', String(d));
      expect(r.code, String(d)).toBe('DURATION_TOO_LONG');
      expect(r.message, String(d)).toMatch(/^[A-Za-z0-9 .()]+$/); // no markup characters can come from the typed text
      expect(r.message, String(d)).toContain(`You entered ${d} minutes (${d - 120} minute`);
    }
  });
});

describe('neighbours of the change stay exactly as before', () => {
  it('0 minutes is still INVALID_DURATION with its own message', () => {
    expect(ask('12:00', '0')).toEqual({
      available: false,
      code: 'INVALID_DURATION',
      kind: 'Check your input',
      message: 'Duration must be a whole number of minutes greater than zero (at most 120).',
    });
  });
  it('overlap, blocked room and adjacent intervals are decided as before', () => {
    expect(ask('10:30', '60')).toMatchObject({ code: 'OVERLAP', kind: 'Unavailable', message: 'Overlaps an existing booking (10:00-11:00).' });
    expect(ask('12:00', '60', true)).toMatchObject({ code: 'BLOCKED', kind: 'Unavailable' });
    expect(ask('11:00', '60')).toMatchObject({ code: 'OK' });
    expect(ask('09:30', '30')).toMatchObject({ code: 'OK' });
  });
  it('blocked beats too long; too long beats overlap (rule order unchanged)', () => {
    expect(ask('12:00', '121', true).code).toBe('BLOCKED');
    expect(ask('10:30', '150').code).toBe('DURATION_TOO_LONG');
  });
  it('the new text is used ONLY for DURATION_TOO_LONG: other rules keep their own messages, even with a duration over 120', () => {
    expect(ask('12:00', '150', true)).toEqual({ available: false, code: 'BLOCKED', kind: 'Unavailable', message: 'This room is blocked and cannot be booked.' });
    expect(ask('23:00', '150')).toEqual({ available: false, code: 'AFTER_MIDNIGHT', kind: 'Check your input', message: 'The booking must end by 24:00 on the same day.' });
    expect(ask('08:00', '150')).toEqual({ available: false, code: 'PAST_START', kind: 'Check your input', message: 'Start time must be after the current time (09:00).' });
  });
  it('a request never changes the bookings (frozen room, repeated checks give the same answer)', () => {
    const r = room();
    const before = JSON.stringify(r);
    const a = decide({ start: '12:00', duration: '121', blocked: false }, r);
    const b = decide({ start: '12:00', duration: '121', blocked: false }, r);
    expect(JSON.stringify(r)).toBe(before);
    expect(a).toEqual(b);
  });
});
