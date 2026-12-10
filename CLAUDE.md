# Athleet

## Release notes: required with every push

Users read `web/src/releaseNotes.ts` in the app's "What's new" pop-up. When a change is something a user can notice
(web or backend), add it there in the same commit:

- Add a new entry at the top with the push date and a counter (`2026-12-10.01`). Once an entry has been pushed, do not
  add to it: people who already closed it would never see the addition.
- One plain sentence per change, written for the person using the app. No class names, endpoints or file names.
- Set `module` (and `level`) so it only reaches roles that have that part of the app.

Internal-only pushes (refactors, CI, docs) need no entry: put `[skip notes]` in the commit message.
