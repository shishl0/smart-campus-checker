// Pure booking rules for the ONE-room availability checker (AC1-AC6).
// No DOM, no globals, no mutation: every function only reads its arguments and returns a value.
// Times are integer minutes after midnight. One data format and one booking policy -> plain
// functions, no Adapter / Strategy / Factory.

export const NOW = 540; // fixed "current time" = 09:00
export const DAY_END = 1440; // 24:00
export const MAX_DURATION = 120;

// "HH:MM" (1-2 digit hour, 2 digit minute 00-59) -> minutes after midnight, or null if malformed.
// The caller trims the text (the page reads it from an input field).
export function parseTime(text) {
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

// minutes after midnight -> "HH:MM"
export function formatTime(minutes) {
  const h = Math.floor(minutes / 60);
  const mm = minutes % 60;
  return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
}

// Two half-open intervals overlap only if each starts before the other ends,
// so intervals that merely touch at an endpoint do NOT overlap (AC4).
export function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

// Checks the interval itself (AC1, AC2), not the room. Returns null when it is fine,
// otherwise { code, reason }. The order of the checks is the order of the original page code.
export function validateInterval(start, end, now = NOW) {
  if (start >= end) return { code: 'reversed', reason: 'End time must be after start time.' };
  if (end > DAY_END) return { code: 'after-midnight', reason: 'The booking must end by 24:00 on the same day.' };
  if (start <= now) {
    return { code: 'past', reason: 'Start time must be after the current time (' + formatTime(now) + ').' };
  }
  if (end - start > MAX_DURATION) {
    return {
      code: 'too-long',
      reason: 'A booking can last at most ' + MAX_DURATION + ' minutes (you entered ' + (end - start) + ').',
    };
  }
  return null;
}

// Full availability decision for one room: { blocked: boolean, bookings: [{ start, end }] }.
// Returns { available, code, reason }; reason is null when available.
// The room and its bookings are only read, never changed (AC5).
export function checkAvailability(start, end, room, now = NOW) {
  if (room.blocked) {
    return { available: false, code: 'blocked', reason: 'This room is blocked and cannot be booked.' };
  }
  const problem = validateInterval(start, end, now);
  if (problem) return { available: false, code: problem.code, reason: problem.reason };

  for (const b of room.bookings) {
    if (overlaps(start, end, b.start, b.end)) {
      return {
        available: false,
        code: 'overlap',
        reason: 'Overlaps an existing booking (' + formatTime(b.start) + '-' + formatTime(b.end) + ').',
      };
    }
  }
  return { available: true, code: 'ok', reason: null };
}
