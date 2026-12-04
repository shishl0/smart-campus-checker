// Glue between the input layer (validation.js) and the unchanged rule engine (availability.js).
// Produces the output of the shared contract: { available, code, kind, message }.
// Pure: it reads the room and never changes it (AC5). No DOM.
import { checkAvailability, formatTime } from './availability.js';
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
  return { available: false, code, kind: UNAVAILABLE.has(code) ? 'Unavailable' : 'Check your input', message: r.reason };
}
