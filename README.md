# Smart Campus Room Availability Checker

A one-page web app (no backend, **fictional data only**): a student types a **start time** and a **duration in minutes**
for one fictional room (R101 "Aral Seminar Room", one booking 10:00-11:00, fixed "now" = 09:00) and sees
**Available**, **Unavailable** or **Check your input** with a reason code. It only checks; it never saves a booking.

The rules are written down in [`docs/contract.md`](docs/contract.md) (acceptance criteria AC1-AC6, decision table,
exact messages).

## Setup

```bash
npm ci               # exact versions from package-lock.json (Node 22+; tested with Node 24)
npm run dev          # page at http://localhost:5174 (long-running; stop with Ctrl+C)
```

## Tests

```bash
npm test             # Vitest: 3 files, pure modules, no browser needed
npm run ui-check     # the same case table in real Chrome at 1100 px and 390 px (dev server must be running)
```

`ui-check` needs Google Chrome; set `CHROME_PATH` if it is not in the default place and `APP_URL` if the page runs elsewhere.

## Project layout

| File | Role |
|---|---|
| `index.html`, `style.css`, `app.js` | page: reads the fields, shows the answer (`textContent` only) |
| `validation.js` | input layer: typed texts -> numbers or `INVALID_START` / `INVALID_DURATION` |
| `availability.js` | booking rules (frozen: a test checks its sha256) |
| `decision.js` | glue: validation + rules -> `{ available, code, kind, message }` |
| `tests/` | unit tests and the case table `testcases.json` |
| `scripts/ui_check.mjs` | real-Chrome check of the same case table |

## Working on this repository

Read [`CONTRIBUTING.md`](CONTRIBUTING.md): one issue per change, one branch per issue, pull request + review + tests
before anything reaches `main`. Rules for AI agents are in [`AGENTS.md`](AGENTS.md).
