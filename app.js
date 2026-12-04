// Smart Campus Room Availability Checker - ONE room, code-based solution (Practice #12).
// UI layer only: reads the inputs, calls decide() (validation.js + availability.js), updates the screen.
// No booking rule lives here. Messages are written with textContent, never innerHTML (XSS).
import { formatTime, overlaps } from './availability.js';
import { decide } from './decision.js';
import { validateInput } from './validation.js';

const room = {
  id: 'R101',
  name: 'Aral Seminar Room',
  bookings: [{ start: 600, end: 660 }], // fictional, read only
};
const IDLE_TEXT = 'Enter a start time and a duration, then press the button.';
const RULES_TEXT = 'Rules: start after 09:00, duration 1-120 minutes, same day (until 24:00).';

const $ = (id) => document.getElementById(id);
const state = { blocked: false };

function showResult(r) {
  const box = $('result');
  box.className = r.available ? 'ok' : r.kind === 'Unavailable' ? 'bad' : 'warn';
  box.setAttribute('data-state', r.available ? 'available' : r.kind === 'Unavailable' ? 'unavailable' : 'invalid');
  box.setAttribute('data-code', r.code);
  box.setAttribute('data-available', String(r.available));
  box.textContent = '';
  const verdict = document.createElement('strong');
  verdict.className = 'verdict';
  verdict.textContent = r.kind;
  const reason = document.createElement('span');
  reason.className = 'reason';
  reason.textContent = r.message;
  box.append(verdict, ' ', reason);
}

function clearResult() {
  const box = $('result');
  if (box.getAttribute('data-state') === 'idle') return;
  box.className = '';
  box.setAttribute('data-state', 'idle');
  box.setAttribute('data-code', '');
  box.setAttribute('data-available', '');
  box.textContent = IDLE_TEXT;
}

// Existing bookings; the ones that clash with the typed time are highlighted. Nothing is ever changed.
function renderBookings(start, end) {
  const list = $('booking-list');
  list.textContent = '';
  for (const b of room.bookings) {
    const li = document.createElement('li');
    li.textContent = formatTime(b.start) + '-' + formatTime(b.end);
    if (start !== null && overlaps(start, end, b.start, b.end)) li.className = 'conflict';
    list.appendChild(li);
  }
}

// Live feedback while typing: an old verdict must not outlive an edit.
function onInput() {
  clearResult();
  const hint = $('hint');
  hint.className = 'hint';
  const s = $('start').value.trim();
  const d = $('duration').value.trim();
  if (s === '' && d === '') {
    hint.textContent = RULES_TEXT;
    renderBookings(null, null);
    return;
  }
  const r = decide({ start: s, duration: d, blocked: state.blocked }, room);
  const v = validateInput(s, d);
  hint.textContent = r.available ? 'Times look valid. Press "Check availability".' : r.message;
  if (!r.available) hint.className = 'hint warn';
  renderBookings(v.ok ? v.start : null, v.ok ? v.end : null);
}

function onCheck() {
  showResult(decide({ start: $('start').value, duration: $('duration').value, blocked: state.blocked }, room));
}

function init() {
  $('start').addEventListener('input', onInput);
  $('duration').addEventListener('input', onInput);
  $('check-btn').addEventListener('click', onCheck);
  $('blocked-toggle').addEventListener('change', (e) => {
    state.blocked = e.target.checked;
    onInput();
  });
  renderBookings(null, null);
}

init();
