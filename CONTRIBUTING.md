# Contributing: issue -> branch -> commit -> pull request -> review -> merge

1. **Issue first.** No code change without an issue: problem, current behaviour, expected behaviour, acceptance criteria, owner, labels.
2. **One branch per issue**, named `fix/<topic>`, `feat/<topic>` or `test/<topic>`. Never commit directly to `main`.
3. **Small commits with meaningful messages** that name the issue (`refs #N` / `closes #N`). Tests first when a behaviour changes.
4. **Pull request** from the branch into `main`: link the issues, describe the problem, the changed files, the test evidence and the risks;
   attach before/after screenshots for UI text.
5. **Review by someone who did not write the change.** Checklist: correctness against the issue, tests, security (no secrets, no unsafe
   input handling, no excessive permissions), maintainability (small diff, clear names), evidence.
6. **Merge gates** (all must hold, otherwise write NO MERGE and the next steps in the PR):
   - the issue is clear and linked to the PR
   - the diff is focused: no secrets, no unrelated changes
   - `npm test` passes and the evidence is visible in the PR
   - every reviewer question is answered
   - a **human** reviewer approved
7. **AI assistants and agents** may propose a branch, diff, test log or pull request. They never push to `main`, never merge, never
   deploy and never get secrets or production access. A human reads the diff and decides.

Booking decisions and the fictional booking data are changed only through an issue that says so.
