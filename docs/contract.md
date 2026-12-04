# Smart Campus Room Availability Checker - requirement sheet (contract)

One fictional room, fictional bookings, no personal data. The expected values in `tests/testcases.json` come from this sheet.

## User story

As a student, I want to type a start time and a duration for one campus room and see a clear
"Available" or "Unavailable" decision with a reason, so that I know whether I can use the room,
without anything being booked or changed.

## Fixed fictional data (identical in both solutions, frozen from the Practice #10 project)

| Item | Value |
|---|---|
| Room | R101 "Aral Seminar Room" (one room only) |
| Current time (fixed for the demo) | 09:00 (540 minutes after midnight) |
| Existing bookings | exactly one: 10:00-11:00 |
| Blocked flag | a switch for the room; default OFF |
| Personal data / login / payment / database | none |

## Six acceptance criteria (the slide's AC1-AC6, unchanged)

- **AC1** Start time must be in the future (strictly after 09:00; 09:00 itself is NOT in the future).
- **AC2** Duration must be greater than zero and at most 120 minutes (exactly 120 is allowed).
- **AC3** Overlapping bookings are unavailable (touching at an endpoint is NOT an overlap).
- **AC4** A blocked room is unavailable.
- **AC5** Show a clear decision without changing the existing bookings.
- **AC6** Invalid input gets an understandable message (no crash, no blank result, no raw error).

Note: the slide numbers overlap = AC3 and blocked = AC4. The old Practice #10 numbering was the other way round;
only the numbering differs, the rules are the same.

## Inputs

| Name | Type | Rule |
|---|---|---|
| `start` | text | after trimming, `H:MM` or `HH:MM` (minutes 00-59; the hour is not range-checked here, a start after 24:00 simply ends up in rule 4) |
| `duration` | text | after trimming, only digits `0-9` (a whole number of minutes; leading zeros allowed, "1e2", "1.5", "-5", "60abc" are NOT whole numbers) |
| `blocked` | boolean | the room-status switch |
| bookings | fixed list | `[{start: 600, end: 660}]` - read only |

The end time is computed: `end = start + duration`.

## Outputs

| Field | Meaning |
|---|---|
| `available` | boolean, `true` only for code `OK` |
| `code` | one reason code (table below) |
| `kind` | the headline word shown to the student: `Available`, `Unavailable` (a real room conflict) or `Check your input` (a validation error) |
| `message` | the visible text, exactly as in the table |

## Decision order (first rule that fires wins) and exact messages

| # | Condition | `code` | `kind` | `message` |
|---|---|---|---|---|
| 1 | `start` is not a valid time | `INVALID_START` | Check your input | `Enter the start time as HH:MM, for example 14:30.` |
| 2 | `duration` is not a whole number, or is 0 | `INVALID_DURATION` | Check your input | `Duration must be a whole number of minutes greater than zero (at most 120).` |
| 3 | room is blocked | `BLOCKED` | Unavailable | `This room is blocked and cannot be booked.` |
| 4 | `end` is after 24:00 | `AFTER_MIDNIGHT` | Check your input | `The booking must end by 24:00 on the same day.` |
| 5 | `start` is not after 09:00 | `PAST_START` | Check your input | `Start time must be after the current time (09:00).` |
| 6 | `duration` is more than 120 | `DURATION_TOO_LONG` | Check your input | `A booking can last at most 120 minutes. You entered N minutes (X minute(s) too long). Enter 120 minutes or less.` (X = N - 120; "1 minute" for one, "X minutes" otherwise) |
| 7 | `[start, end)` overlaps an existing booking | `OVERLAP` | Unavailable | `Overlaps an existing booking (10:00-11:00).` |
| 8 | none of the above | `OK` | Available | `Aral Seminar Room is free from HH:MM to HH:MM (N minutes).` |

Rules 3-8 follow the rule order of the booking engine (`availability.js`, its sha256 is checked by
`tests/decision.test.js`); rules 1-2 are the input layer for "start + duration". "Blocked wins over range errors, but not over unreadable input" is the old behaviour of the page.

## Test inputs

`tests/testcases.json`: T1-T8 are the eight core tests, E1-E28 are extra edge cases. Every case starts from the fixture
(blocked OFF, one booking) unless `blocked` is given.
