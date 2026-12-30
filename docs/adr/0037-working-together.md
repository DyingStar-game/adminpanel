# 0037. Working together: presence, news, notes, and no stale change

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** maintainer
- **Scope:** the BFF, Nebula

## Context

Several people act on the same moving world. Nobody saw the others; in most services the last to write
won, silently. This is no shared document: there is nothing to merge. One must be shown, told, and
refused when what one saw is out of date.

## Options considered

For what is out of date:

1. **A version on each row of each service**: right down to the service, but a change of schema and of
   contract in all of them, and in those to come.
2. **A lock while someone edits**: left behind by a closed tab, and blocks for a mere look.
3. **The common journal** (ADR 0035): it already knows who changed what, whatever the service.

For the news:

1. **A stream (SSE)**: at once, but it is cut at each update and needs a relay between pods.
2. **One small call every 5 seconds**, for a team of some tens of people.

## Decision

We will implement option 3, and option 2.

- **Nebula says up to which change of the others its user had seen** when they opened the thing at hand
  (`X-Seen-Change`). The BFF looks in the journal for a later change to the same thing by someone else, and
  answers 409 `CHANGED_MEANWHILE` with who and what. Nebula says it and reads the thing again; trying again
  goes through. One middleware, for every route there is and will be.
- **`POST /api/team/live`** says where one looks and brings who is there and what they changed, in the
  sections one may read. Nebula then reads again what the change touched.
- **Presence** is an unlogged table; without news for 30 seconds someone has left. A player or a report
  being looked at is not told. One may **stay unseen**: that hides where one is, never what one does.
- **Following** someone is seeing their view; moving the map stops it.
- **Notes** are left on the ground of a body, for the whole team. Their author, or who may delete objects,
  takes them away.

## Consequences

- A new service or screen is protected as soon as its writes go in the journal.
- What the game or a service's own screen changes is not in the journal: no refusal for it. Nor for two
  writes within the same instant.
- News come within 5 seconds. If that is too slow one day, a stream can replace the call: same answer.
- The panel's own pages do not say what was seen, and are not refused; they are being replaced.
