# 0035. Nebula: the panel as a map one acts on

- **Status:** Proposed (work started at the maintainer's request, 2026-12-29)
- **Date:** 2026-12-29
- **Deciders:** maintainer
- **Scope:** Frontend (`apps/nebula`), BFF (static files, one flag on the body map)
- **Builds on:** [ADR 0010](./0010-frontend-stack.md) (stack),
  [ADR 0014](./0014-atomic-design-shadcn.md) (components),
  [ADR 0018](./0018-planetary-map.md) (coordinates),
  [ADR 0023](./0023-keycloak-authentication.md) (permissions),
  [ADR 0025](./0025-universe-simulation-section.md) (network of villages)

## Context

The panel has a section per service. Running a universe asks other questions: what is going on
*there*, who lacks what, what can I do about it. The maintainer wants a tool as clear and playful
as a god game or a simulation game, light, and usable by people who are not developers.

First rule set by the maintainer: **everything the panel does must be possible in Nebula before
Nebula does anything more.** Second: it stays approachable, clear, playful. Third: life on the map
(carriers, traders, people) when its cost is low.

## Options considered

1. **Rewrite each section for the map.** Best fit, months of work, and two codes to maintain that
   drift apart: a law form fixed in one is still broken in the other.
2. **A map page inside the panel.** Cheap, but the map stays one page among twenty.
3. **Another shell on the same screens.** The map is the page; the panel's own routes open over it.
   Full parity from the first day; native sheets then replace screens where the map does better.
4. For drawing: **Three.js / WebGL** (a real globe, one more large dependency, labels and picking to
   rewrite), **Leaflet** (flat, no globe, one element per thing), or **one 2D canvas** with an
   orthographic projection.

## Decision

Option 3, on a 2D canvas.

- **`apps/nebula`** is a second app, served by the same BFF under `/nebula/` (`NEBULA_DIR`): same
  session, same API, same rights. It takes the panel's generated `routeTree` and replaces the root
  component and the home page only. The panel's code knows nothing of Nebula (lint rule): its menu only
  links to it, and Nebula links back.
- **Six subjects** (territory, economy, NPCs, players, nature, objects), one at a time. Each
  colours the map, lists at most fifty things, the most pressing first, and holds the panel's
  screens of its field (`lib/subjects.ts`). **`parity.test.ts` fails when a panel route is under no
  subject.**
- **Territory holds politics and laws; corporations are economic.** Every level of `social`
  (commune, agglomeration, department, region, country, federation) is read from its contract, none
  is assumed: levels may be skipped, an entity may stand alone. The map paints who holds the
  villages at the level that suits the zoom, or at a chosen one. No border exists in any service:
  the paint is drawn around villages, and says so. An entity can be attached to any higher level.
- **One sheet per thing**, always the same shape: a name, one sentence, three figures at most, one
  main action. An action that cuts, stops or deletes says its effect before the second click.
- **A resource has its chain** (`lib/chain.ts`): dug, in stock, to carry, used, with the step where
  it jams and, for each village that lacks it, why. The causes follow the rules of the simulation's
  planner, so they say what it will do; a change of those rules must be made here too. Nobody knows
  whether a mission offered has been taken: Nebula says "offered", not "on its way".
- **One projection** from the globe to the street, north up and east as on the panel's map. Nothing
  is written for a given system or planet.
- **Simulated life is a drawing, and says so.** Dots follow what the simulation holds: open orders,
  routes, population. No service knows where a given truck is, and saved positions do not move, so
  Nebula never pretends to show it. The dots stop when the simulation is paused, can be switched
  off, and start off for people who ask their system for less motion.
- **Links follow the roads of the game.** The simulator finds the shortest way along them between
  linked villages, and counts its distances by it (its ADR 0025); the map draws the same line
  (`lib/paths.ts`) and goods move along it. A link without a road is straight, and dotted.
- **A shortage is something asked for and missing.** An empty shelf without threshold nor
  consumption is not one: on the dev data, the 53 villages shown "out of stock" were all that,
  and hid the 54 really running low on ore.
- **Scale**: things close together are one sign with a count; heavy types are read for the Objects
  subject only; drawing stops when nothing moves.

## Consequences

- A screen added to the panel is in Nebula once its subject is chosen.
- Nebula depends on the panel's internals through `@/`: a refactor there is typechecked here.
- The panel's screens keep their own look in the drawer until a sheet replaces them.
- Computers only (from 1000 px wide), as the panel.
- Next, once parity is accepted: what the panel cannot do (history and convoys of
  `universesimulator`'s population engine, several people at once, versions of a decision).

### The dock and heat (2026-12-29)

The subjects sit at the bottom, each an icon over its name. What the chosen one offers stands in a
row of icons right above: first what the map shows, then the panel's screens. The list on the left
only lists.

Over the economy, the map can be warmed by shortages (the worst stock of each village) or by
transport (the mass ordered and not delivered, along roads and around mines). It is computed in the
browser from the network already read, for all resources or the one looked at. Life is still
meanwhile, so that its dots are not read as heat.

A resource is raw or refined by the simulator's `refinedFrom`: a refined one is never shown as dug.

### The ground, the towns and the weather (2026-12-29)

What the map draws is the game's own data, made simple: plain solids and matte colours, calm enough
that signs and names stay in front. Every new thing drawn follows that look.

- **Ground**: heights, rock zones and roads come from the tile service the game streams its planets
  from, relayed by the BFF (`TERRAIN_URL`). Rock colours are generated from the game's catalogue. A body without tiles is a plain ball.
- **Towns**: from 9 m a pixel, `GET /api/bodies/:uuid/around` gives what stands around a village, and
  each building is drawn from a kit generated from the game's scenes
  (`make game-sync`): a new building needs no code. The camera
  leans as it comes close, and the right button turns it. People in the streets are as many as the
  simulation says; where they walk is a drawing.
- **Weather**: read from the game's weather service (`WEATHER_URL`) on a 5° grid; where that service
  runs its full model of the air, the game follows it and so does the map. The panel never changes
  the weather itself; a wall of dust is an event the simulator makes (its ADR 0029), and the panel only
  makes one vanish.
- **What is copied from the game is generated**, never typed: `make game-sync` reads its files
  again, says what changed and writes it; a step stops when the game works differently from what
  the code expects. The ground, the weather, the buildings standing and their places are read live
  and need nothing.
- **Layers** (shortages, transport, weather, temperature) are entries of a subject in
  `lib/subjects.ts`; the dock, the store and the legends know none of them by name.
- Services read without a token go through `lib/openService.ts` in the BFF, and what everybody
  shares for a while through `lib/kept.ts`.

### Who and what is there, and inside buildings (2026-12-29)

- **Places, not only villages**: a mining field is read and drawn as a town is (`useTowns`,
  `placesNear`), many being far from any village. A field draws its rocks, a village all the rest.
- **People are of two kinds.** The crowd is the game's own (below). NPCs and players stand
  where the game last saved them, in the colour of their sign, under a pin seen over the roofs.
- **The crowd is worked out, not sent** (`src/crowd/`): as in the game, a citizen's place follows
  from the village's seed, their number and the hour. `around` gives the seed, size and rules saved
  with the village; `plan.ts` follows `crowd_plan.gd`. Tests hold it against places the game's
  own code worked out (`samples.json`), to 20 cm. Left out: steps aside for a player or
  another citizen, storm alarms, days of a convoy or an inspection.
- **`pnpm game:check` says when the game's crowd changed**; `game:sync` then takes Godot
  (`GODOT_BIN`) to export places and streets. A change in `crowd_plan.gd` itself is brought to
  `plan.ts` by hand: its test fails until then.
- **Hours and daylight are the game's** (`lib/sky.ts`), from its own orbits and the time. The
  positions persistence holds come from another service and put the sun hours away.
- **The crowd costs an image a few milliseconds at most**: new days and steps each have their
  share (`AT_ONCE_MS`), a big crowd being moved on by turns.
- **Buildings open as one comes closer** (`cutAt`): the graphics card skips what is above a height
  that goes down with the zoom, so roofs go first, then floors. Homes show the game's own
  furniture; other buildings show their walls and a floor, the kit having nothing more of them.
- **One sheet for any object**: `lib/facts.ts` reads what the game saved of it. One more type is one
  more entry there.
- The game's save is about a minute old: nothing here is live to the second.

### Adjust and foresee (2026-12-30)

- **A village's settings are tried before they are saved.** Its sheet opens the days to come: what it
  burns, the work it can do, its savings, the lodging unpaid, its people; today's curve in grey, the
  one tried in colour. Curves and sliders are seen together.
- **The simulator works it out** (its ADR 0024), with the steps it really runs: Nebula holds no model
  of the economy. Asking is a `GET`, so the record of writes stays one of writes.
- **What players will bring is a slider, not a guess**: nothing yet says how much they deliver.
- **Saving is for this village only**, in two clicks, the changes written out.
- A new setting is one more entry in `lib/forecast.ts`; a test fails while the simulator's contract
  has one that is missing there.

### The past (2026-12-29)

- **Over the economy one goes back in time**: a bar gives the instant, how many villages were short at
  each, and plays them. The map, the list and the sheets are drawn from a network put back as it was
  (`lib/past.ts`): they do not know the past exists, but for what they must not say of it.
- **Everything comes at once** (the simulator's ADR 0026, at most 96 instants), so moving through time
  asks nothing.
- **What was not written down is left out, not guessed**: goods on the road, NPCs, players, why
  something was missing. Needs are today's, and the bar says so.
- **Nothing is changed from the past**, and "À traiter" keeps to the present.
- A village's sheet shows its curves (`PastSheet`), with the chart of the forecasts.

### Events (2026-12-29)

- **Nebula knows no kind of event.** The simulator tells its kinds with their names (its ADR 0027), and
  one more shows without a change here; walls of dust come from the weather in the same shape. All of
  them are what the game plays: nothing is invented.
- **One filters, colours and signs by family** (`lib/events.ts`): few enough for hues that
  colour-blind readers tell apart, however many kinds. A family never met goes with "other".
- **A layer any subject about villages may lay over its map**, as heat is; its panel takes the place of
  the list: now, then the days to come, found by name. The map announces one day ahead, paler: more
  would put a sign over every village.
- **What happens at an hour of the village's day follows its own sun**, as in the game.
- Fifty thousand events of fifty kinds over five thousand villages are a test.

### Planning events (2026-12-29)

- **From the sheet of a village**: what, when, then the effect before the second click; it is called off
  there until it begins. The kinds, who may, the moments and the effects are told by the simulator (its
  ADR 0028).
- **Rights** (maintainer): narrators plan every kind, as admins do (2026-12-30; at first, not what costs
  the treasury), and write missions that pay. `/api/events` is apart from `/api/simulation`, which narrators do not have.
- **Moments that cannot be are not offered**; the simulator checks again, and its refusal is said.

### Scenarios (2026-12-29)

- **Several events under one name, each some time after the one before**: written from the panel of the
  events, kept by the simulator for the whole staff (its ADR 0029), played from the sheet of a village.
- **The whole story is seen before the second click**: Nebula, which knows the sun of the village, works
  out when each step comes. A step without room then moves to the first moment that has some, and what
  follows moves with it; one that cannot come keeps the scenario from being played.
- **All or nothing** when played, and stopped as a whole: what has begun goes on.
- One village at a time.

### Each one's own work (2026-12-30)

- **Nebula opens on the first subject one acts in** (`acts` in `subjects.ts`): the world for who tells its story,
  the players for who moderates them. An address that is shared still says what to look at.
- **Without a map** (persistence away, or not open to the account) the subjects and their tools stay: people are
  found by name, reports and NPCs are still handled.

- **The narration reads the economy and the NPCs** (`simulation.view`, `npc.see`): one cannot stage a shortage without
  seeing the stocks. It changes neither, and what players did, the moderation of NPCs, their memories and the money
  accounts stay closed to it.

### Acting widely (2026-12-30)

- **Several villages are chosen the same way everywhere** (`VillagePicker`): by name, or all those a filter keeps.
- **Thresholds** of a good are set for many villages from its sheet, in one write, all or none.
- **A scenario is played in up to 50 villages**, one request each: the hours differ with each village's sun, and a
  village without room does not stop the others; those refused are named.
- **Missions written by hand** stand beside the scenarios. One to five steps, done in order: go to a village, bring a good,
  carry one from a village to another, which are what the game is known to play. The form says what the village of
  departure has.
  The narrator says who offers it, and that one pays it from its own account. When it lacks money, the form offers a
  transfer from its power: money that exists, sent where it is needed.

### What waits for someone (2026-12-30)

- **A desk over the map**, opened from "To handle" or the icon row: reports, sanctions in force, place
  names. The panel's tables keep what is over.
- **One decides on a person, not on a message**: reports are gathered by who they are about, by the BFF,
  in a bounded number of reads; it says when some are left out. Reports in hand are still to handle.
- **Several at once**, under the rules of ADR 0024: claimed first, each at its own level. One that is
  refused does not hold the others, and is told.
- **A place name is judged with its place under the eyes**, on whichever body it is.

### The journal (2026-12-30)

- **One for every service**: who changed what, when, and the reason they gave. Written by the BFF, which
  every change goes through and which alone knows the person; each account reads the sections it may.
- **Kept 180 days in the panel's database**, whichever pod wrote it ([ADR 0036](./0036-shared-storage.md));
  without a database it says it is brief.
- **Done from the panel only**: what is done in game or in the studio of the NPCs is in their services.
- `journal.test.ts` refuses a change of the server without words for it.

### Doing everything from the map (2026-12-30)

- **What the panel could do, Nebula does**: trade, the life of a village, laws and zones, money, powers and
  corporations. It uses the panel's own dialogs, hooks and rules, in panels and sheets over the map. The panel keeps
  law and object imports, NPC keys, and the full tables.
- **Placing is one gesture** (`lib/placing.ts`): pick what to move, copy or build, click the ground, turn it, then
  two clicks. An arrow shows where it would stand and look. The checks and writes are those of the panel's forms
  (ADR 0009, 0017, 0022).
- **The height of the ground is guessed** from the closest thing standing on it, since the relief of the game is not
  known here; the distance to it is said.
- **What players do beside missions** comes from the simulator as one list of one shape (its ADR 0030).
- **An announcement** goes to everybody in game, or around a point of the ground. How many would read it is said
  first. `social` sends it on each player's own channel: the game needs no change, and nothing is kept.
- **Unpaid taxes** are added up by `economie`, a line for each taxpayer and power.
