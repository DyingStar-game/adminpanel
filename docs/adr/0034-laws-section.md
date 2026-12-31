# 0034. Laws section: the `law` service in the panel

- **Status:** Proposed
- **Date:** 2026-12-27
- **Deciders:** maintainer, back team (`law`), narration
- **Scope:** Game services (`law`), Frontend
- **Builds on:** [ADR 0024](./0024-game-services-social-first.md) (the per-service pattern),
  [ADR 0023](./0023-keycloak-authentication.md) (permissions, calling the services),
  [ADR 0010](./0010-frontend-stack.md) (forms)

## Context

A new game service, **`law`**, holds the laws of the powers that govern places (ARES and its
villages today). A law never prevents an act: it says when an act is an offence, who is spared, and
what the first offence costs, then the next ones (warning, fine, standing). Laws are versioned, and
can be **on trial**: offences are recorded, nobody is told and nothing is taken.

On ARES's territory the laws are written by the narration teams, who are neither moderators nor
developers. `law`'s Admin API takes the person's token and knows two realm roles: `narrator` writes
laws on trial, `narration_lead` puts them in force, changes or repeals those that are, pardons, and
gives authorizations. `admin` and `supervisor` may do everything.

What the game can see grows with it (an act, a measure, a vehicle type). `law` publishes it as a
**catalogue**, with its labels in English and French.

## Options considered

1. **A form per kind of law** (parking, damage, speed): simple screens, but a change of the panel for
   each new law, and no law nobody thought of.
2. **A JSON or text editor**: everything is possible, for developers only.
3. **One form drawn from the catalogue**, with ready-made laws to start from.

## Decision

Option 3.

- **The section** `/laws` has three tabs in the URL: laws, offences, authorizations, filtered by power. A
  law has its page: its rules as sentences, what it has done, its offences, its versions.
- **The form** is a page, not a dialog: conditions, sanctions by repeat, exemptions, places, dates.
  Acts, attributes, comparisons, values and domains come from the catalogue: a new act of the game
  needs no change here. `lib/lawTemplates.ts` holds the ready-made laws, all on trial.
- **Conditions** can be grouped (at least one, all, except) and a measure compared with another one;
  the form edits the tree `law` stores, as deep as it allows.
- **Levels**: a power is chosen with its level (commune, country, federation...). The laws of every
  level add up in a village; `law` reads the levels from `social`.
- **Inconsistencies** are found by `law` (`/laws/review`, `/laws/findings`): shown while a law is written,
  before it is put in force, on its page and in the list. They inform; `law` refuses the impossible ones.
- **Words** are written a language at a time, in tabs, the viewer's first: the languages come from `law`'s
  catalogue, so one more needs no change here. One is enough, the others say they are to translate. The panel
  sends its language with its calls: `law` words its refusals in it.
- **Zones** are points of interest of the powers (`inventory`), which `law` hands out on the ground of their
  village. They are drawn on a map (`MetricMap`, centred on the village), from the section's own tab or
  from the condition that needs one. Those of the game (a depot) are shown, not moved.
- **Trying a law** on an example is beside the form and on the law's page; `law` computes it, the
  panel holds no rule of its own.
- **Rights**: `law.write` (`narrator` and above) opens the section and writes; `law.enforce`
  (`narration_lead` and above) is asked by the BFF for pardons and authorizations. Whether a law is in force
  is known to `law` alone, which refuses a narrator there; the SPA hides what would be refused.
- **Putting a law in force is confirmed**, its rules read back in sentences.
- **Names**: players and corporations are searched and named through `social` for who may read it; a
  narrator without a moderation role types and sees ids.
- A narrator without a persistence role lands on the laws.

## Consequences

- Narrators sign in to the panel with their role only, and see nothing else of it.
- The form checks what `law` checks (`lib/laws.ts` › `lawFormSchema`) to show a mistake by its
  field: a rule added to `law` first shows as its message until it is added there.
- The words of a value the game sends (`truck`, `depot`) are translated in the panel; a new one shows
  as it is until then.
- Prison and guards noting offences are not in `law` yet; the form already offers the detection by
  guards, marked as not in the game.
- `narrator` and `narration_lead` are asked of the back team's realms (`kubernetes`, `law`'s branch).

## Amendment 2026-12-28: authorizations, subjects, rewards

- What was called a permit is an **authorization** ("autorisation"). It is given to a person (player or
  NPC), a corporation, the citizens of a power, the holders of an office (by its name) or every simulated
  citizen. `social` does not know the trade of an NPC: "every miner" cannot be authorised yet.
- A law says who it bears on (`subjects`): players, simulated citizens, or both.
- An act the catalogue marks `good` (`return`) offers rewards (credits, standing) instead of sanctions.
  Changing between a good and a bad act starts its steps again.
- New ready-made laws: theft, handling, somebody's home, reward for lost goods, somebody's vehicle.

## Amendment 2026-12-28: laws in a file

- The laws that stand (of the power filtered on, or of all) and any single law are **exported** as a JSON
  file; `/laws/import` reads it back, on this server or on another (`lib/lawFile.ts`). `law` needs nothing
  for it: each law goes through `/laws/review`, then is written as a new one.
- The file leaves out what belongs to a server: the power, the dates, the history, whether a law is in
  force. **An imported law is always on trial**, whatever the file says.
- A law names zones and places by id. The file carries their names: the import finds them again by id,
  else by name when only one has it, and shows what it found. What it does not find is asked; the law waits.
- Players and corporations spared by id cannot be found again by a narrator: the import says to check them.
- A law that stands here already, the same, is left out by default: importing a file twice adds nothing.
