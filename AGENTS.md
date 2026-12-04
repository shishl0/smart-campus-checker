# AGENTS.md - Smart Campus Room Availability Checker

## Project
One-page web app. A student checks whether ONE fictional room is free at a typed start time and duration and sees an answer
with a reason. It only checks; it never creates or saves a booking. "Now" is fixed at 09:00 (540 minutes). All data is fictional.

## Structure
- `index.html`, `style.css` - page and styles
- `app.js` - UI layer only: reads the inputs, updates the screen (textContent, never innerHTML)
- `validation.js` - input layer: start text + duration text -> numbers or INVALID_START / INVALID_DURATION
- `availability.js` - all booking rules, pure functions, no DOM. FROZEN: a test checks its sha256
- `decision.js` - glue: validation + availability -> `{ available, code, kind, message }`
- `scripts/ui_check.mjs` - runs the case table in real Chrome at desktop (1100 px) and mobile (390 px) width
- `tests/` - Vitest tests for pure modules; `tests/decision.test.js` feeds `tests/testcases.json`
- `docs/contract.md` - the requirement sheet

## Constraints (do not change)
- Preserve AC1-AC6 exactly (see `docs/contract.md`):
  - AC1 the start time must be in the future: strictly after now (09:00)
  - AC2 the duration must be greater than zero and at most 120 minutes (exactly 120 is allowed); the booking must end by 24:00
  - AC3 reject overlap with an existing booking; intervals touching at an endpoint are allowed
  - AC4 reject every request when the room is blocked
  - AC5 show a clear decision and never change the booking data
  - AC6 understandable feedback for invalid input; usable on desktop and on a narrow mobile screen
- No backend, login, database, external API or booking creation. One room only. No new dependencies.
- Keep element ids (`#start`, `#duration`, `#check-btn`, `#result`, `#hint`, `#booking-list`, `#blocked-toggle`) and the `data-code` / `data-available` attributes of `#result` unchanged: the UI check reads them.
- Never edit `availability.js` or the booking data to make a test pass; booking decisions change only through an issue that says so.

## Engineering rules
- Prefer pure functions and minimal changes. Do not mutate booking fixtures. Keep the layout responsive.

## Workflow rules for humans and AI agents (see CONTRIBUTING.md)
- Work only from an issue, on a branch; never push to `main`, never merge, never deploy.
- No secrets, no production access, no paid services. Fictional data only.
- Return a branch, a diff, test logs and a pull request description; a human approves before merge.

## Safe commands (allowed without asking)
```bash
npm ci                   # exact versions from package-lock.json; never add or upgrade packages
npm test                 # Vitest unit tests
npm run dev              # long-running server (never exits), page at http://localhost:5174; stop it with Ctrl+C or kill the job
npm run ui-check         # real-Chrome check; needs the dev server and Chrome
```

## Verification
- Run `npm test` before and after every change; add focused regression tests first.
- Report changed files, the reason for each, and the exact test output. Never claim a test passed unless it was executed.
- Do not weaken, skip or delete tests to make them pass.

## Forbidden
- Secrets, real personal data, deployments, pushing to `main`, destructive commands, dependency changes without human review.
