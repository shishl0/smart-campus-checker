// Glue between the input layer (validation.js) and the unchanged rule engine (availability.js).
// Produces the output of the shared contract: { available, code, kind, message }.
// Pure: it reads the room and never changes it (AC5). No DOM.
import { checkAvailability, formatTime, MAX_DURATION } from './availability.js';
import { validateInput } from './validation.js';

// engine code -> contract code. The engine's 'reversed' cannot happen here: duration >= 1 is checked first.
const CODE = {
  blocked: 'BLOCKED',
  'after-midnight': 'AFTER_MIDNIGHT',
  past: 'PAST_START',
  'too-long': 'DURATION_TOO_LONG',
  overlap: 'OVERLAP',
  ok: 'OK',
};
// A real room conflict is "Unavailable"; a problem with what the student typed is "Check your input".
const UNAVAILABLE = new Set(['BLOCKED', 'OVERLAP']);

// Issue #1: a student who types too many minutes is told the limit, the entered value with its unit,
// how far over the limit it is and what to do. Only the TEXT changes; the decision (code, available, kind) does not.
// Private on purpose (review R4): it has no guard of its own. decide() calls it only with a whole number from
// validation.js that the engine already found too long and that still ends by 24:00, i.e. 121..899.
function tooLongMessage(duration) {
  const over = duration - MAX_DURATION;
  return (
    'A booking can last at most ' + MAX_DURATION + ' minutes. You entered ' + duration + ' minutes (' +
    over + ' minute' + (over === 1 ? '' : 's') + ' too long). Enter ' + MAX_DURATION + ' minutes or less.'
  );
}

// input: { start: text, duration: text, blocked: boolean }; room: { name, bookings: [{ start, end }] }
export function decide(input, room) {
  const v = validateInput(input.start, input.duration);
  if (!v.ok) return { available: false, code: v.code, kind: 'Check your input', message: v.message };

  const r = checkAvailability(v.start, v.end, { ...room, blocked: Boolean(input.blocked) });
  const code = CODE[r.code];
  if (code === undefined) throw new Error('Unexpected rule code from availability.js: ' + r.code);
  if (code === 'OK') {
    return {
      available: true,
      code,
      kind: 'Available',
      message: room.name + ' is free from ' + formatTime(v.start) + ' to ' + formatTime(v.end) + ' (' + v.duration + ' minutes).',
    };
  }
  // The engine's own reason for 'too-long' ("... (you entered 121).") is replaced ON PURPOSE: availability.js is frozen
  // (sha256 test) and issue #1 changes only this text. Every other rule keeps the engine's reason (review R1).
  const message = code === 'DURATION_TOO_LONG' ? tooLongMessage(v.duration) : r.reason;
  return { available: false, code, kind: UNAVAILABLE.has(code) ? 'Unavailable' : 'Check your input', message };
}
