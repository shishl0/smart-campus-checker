// Contract tests: the shared case table (tests/testcases.json, written from docs/contract.md) is fed to decide().
// Expected values come from the contract, not from the code.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { decide } from '../decision.js';
import { parseDuration, validateInput } from '../validation.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const shared = JSON.parse(read('./testcases.json'));
const cases = [...shared.required, ...shared.extra];
const stateCases = cases.filter((c) => c.type === 'state');
const plainCases = cases.filter((c) => c.type !== 'state');

function deepFreeze(value) {
  Object.values(value).forEach((v) => {
    if (typeof v === 'object' && v !== null) deepFreeze(v);
  });
  return Object.freeze(value);
}
// the fixed fictional room of the contract: one booking 10:00-11:00 (the blocked flag is an INPUT, not part of the room)
const makeRoom = () => deepFreeze({ id: 'R101', name: 'Aral Seminar Room', bookings: [{ start: 600, end: 660 }] });

describe('booking rule engine is untouched (a change request must not alter booking decisions)', () => {
  it('availability.js still has the frozen sha256 of the baseline', () => {
    const sha = createHash('sha256').update(read('../availability.js')).digest('hex');
    expect(sha).toBe('79de9fb61ebc9e6ea0367990645b5ba682e9a1315d397619dc97994c0e358521');
  });
});

describe('case table (tests/testcases.json)', () => {
  it('the shared file has the eight slide tests T1-T8 and at least one extra case', () => {
    expect(shared.required.map((c) => c.id)).toEqual(['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8']);
    expect(shared.extra.length).toBeGreaterThan(0);
  });

  for (const c of plainCases) {
    it(`${c.id}: ${c.description}`, () => {
      expect(decide(c.input, makeRoom())).toEqual(c.expected);
    });
  }

  for (const c of stateCases) {
    it(`${c.id}: ${c.description}`, () => {
      const room = makeRoom();
      const before = JSON.stringify(room);
      for (const id of c.steps) {
        const step = cases.find((x) => x.id === id);
        decide(step.input, room); // frozen room: any mutation would throw (strict-mode ES module)
      }
      expect(JSON.stringify(room)).toBe(before);
      expect(room.bookings.map((b) => `${String(Math.floor(b.start / 60)).padStart(2, '0')}:${String(b.start % 60).padStart(2, '0')}-${String(Math.floor(b.end / 60)).padStart(2, '0')}:${String(b.end % 60).padStart(2, '0')}`)).toEqual(c.expected.bookings);
    });
  }
});

describe('result shape (output contract)', () => {
  it('has exactly available, code, kind, message', () => {
    expect(Object.keys(decide({ start: '12:00', duration: '60', blocked: false }, makeRoom())).sort()).toEqual(['available', 'code', 'kind', 'message']);
  });
  it('available is a real boolean and is true only for OK', () => {
    for (const c of plainCases) {
      const r = decide(c.input, makeRoom());
      expect(typeof r.available).toBe('boolean');
      expect(r.available).toBe(r.code === 'OK');
    }
  });
  it('a typed value is never copied into the message (no markup reaches the page)', () => {
    const r = decide({ start: '12:00', duration: '<b>9</b>', blocked: false }, makeRoom());
    expect(r.message).not.toContain('<');
  });
});

describe('validation layer', () => {
  it('parseDuration accepts digits only', () => {
    expect(parseDuration('60')).toBe(60);
    expect(parseDuration('060')).toBe(60);
    expect(parseDuration('0')).toBe(0);
    for (const bad of ['', '1.5', '-5', '60abc', '1e2', '+30', ' 60', 'abc', '٣٠']) expect(parseDuration(bad), JSON.stringify(bad)).toBeNull();
  });
  it('validateInput trims, then returns the numbers or the first error code', () => {
    expect(validateInput('  12:00 ', ' 60 ')).toEqual({ ok: true, start: 720, end: 780, duration: 60 });
    expect(validateInput('abc', '60')).toMatchObject({ ok: false, code: 'INVALID_START' });
    expect(validateInput('12:00', '0')).toMatchObject({ ok: false, code: 'INVALID_DURATION' });
    expect(validateInput('abc', '0')).toMatchObject({ ok: false, code: 'INVALID_START' }); // start is checked first
  });
});
