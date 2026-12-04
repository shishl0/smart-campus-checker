// Input layer for "start time + duration" (rules 1-2 of the shared contract).
// Pure functions, no DOM. It only turns the typed TEXT into numbers or an error code;
// it does NOT decide availability (that is availability.js, unchanged from the baseline).
import { parseTime } from './availability.js';

export const INVALID_START_MESSAGE = 'Enter the start time as HH:MM, for example 14:30.';
export const INVALID_DURATION_MESSAGE = 'Duration must be a whole number of minutes greater than zero (at most 120).';

// Whole number of minutes: digits 0-9 only. Number()/parseInt() alone would accept "1e2", "60abc", " 60", "0x10".
export function parseDuration(text) {
  return /^[0-9]+$/.test(text) ? parseInt(text, 10) : null;
}

// Trims both texts, then returns { ok: true, start, end, duration } (minutes) or { ok: false, code, message }.
// The start is checked first, so an unreadable start wins over an unreadable duration.
export function validateInput(startText, durationText) {
  const start = parseTime(String(startText).trim());
  if (start === null) return { ok: false, code: 'INVALID_START', message: INVALID_START_MESSAGE };
  const duration = parseDuration(String(durationText).trim());
  if (duration === null || duration === 0) {
    return { ok: false, code: 'INVALID_DURATION', message: INVALID_DURATION_MESSAGE };
  }
  return { ok: true, start, end: start + duration, duration };
}
