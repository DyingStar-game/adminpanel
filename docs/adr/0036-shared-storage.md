# 0036. The panel keeps nothing in a pod

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** maintainer
- **Scope:** the BFF

## Context

Sessions and sign-ins under way lived in the memory of the BFF (ADR 0023), the common journal in files
on a disk held by one pod (ADR 0035). So the panel ran as a single pod: each update cut it off, a
restart signed everybody out, and a second pod would have refused the sessions of the first. The
maintainer wants it to scale, to last and to survive a failure, as a service of the cluster does.

## Options considered

1. **A shared disk** (`ReadWriteMany`): no such storage in the cluster; files are a poor place for
   sessions, and for filtering a journal.
2. **Valkey for the sessions, a database for the journal**: two dependencies, for some tens of people.
3. **Sessions in the cookie**, encrypted: tokens with their roles do not fit in 4 KB, and a sign-out
   cannot take a cookie back.
4. **One PostgreSQL**, run by CloudNativePG like those of the other services: replicated, backed up, known
   to the team.

## Decision

We will implement option 4: `DATABASE_URL`, a database of the panel's own.

- **`storage/shelf.ts` keeps things for a while, by key**: sessions, sign-ins under way, the last object
  definitions read from GitHub. One implementation in the database, one in memory (development, tests).
- **What it holds is sealed** (AES-256-GCM, a key derived from `OIDC_CLIENT_SECRET`) and session ids are
  hashed: the database, or its backup, opens no session. A new client secret signs everybody out.
- **A session is refreshed by one pod at a time** (row lock), as Keycloak may take a refresh token once.
- **An outage signs nobody out**: a database or a Keycloak that does not answer gives a 503, and the
  session goes on afterwards. Only a refusal of Keycloak (`invalid_grant`) ends it.
- **The journal is a table**, read by its indexes, a page at a time; old lines are deleted once a day.
- **Definitions**: a reading of GitHub that misses a file is not used; the last good one, shared, is.
  The bundled snapshot is the last resort.
- **Migrations are run at start**, under a lock, and only add: the version before still runs meanwhile.
- **`/health` says that the process answers, `/health?deep=1` that its database does too** (readiness).
- On `SIGTERM`, what is being answered is finished.

What stays in memory is cache: each pod may have its own.

## Consequences

- Any number of pods; updates are not seen; losing a machine is not either, with a standby database.
- Without `DATABASE_URL` the panel works as before: one process, sessions and journal lost with it.
- The panel does not work without its database, as nobody is known then.
- Any later need to share something (presence, notes) has its place.
