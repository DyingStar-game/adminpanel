/**
 * What a signed-in user may do in the panel, derived from their Keycloak roles (ADR 0023). The
 * BFF enforces it on every route; the SPA only hides what the user may not do.
 */
export const Permission = {
  persistenceRead: 'persistence.read',
  persistenceCheck: 'persistence.check',
  persistenceWrite: 'persistence.write',
  persistenceDelete: 'persistence.delete',
  /** `social` moderation: stats, log, reports, player sheets, sanctions, warnings and mutes. */
  socialModerate: 'social.moderate',
  /** Suspensions and bans. */
  socialSanctionSevere: 'social.sanctionSevere',
  /** Reputation adjustments. */
  socialReputation: 'social.reputation',
  /** Acting on reports escalated to the `admin` level (the panel's rule, ADR 0024). */
  socialReportsAdmin: 'social.reportsAdmin',
  /** Acting on reports escalated to the `supervisor` level. */
  socialReportsSupervisor: 'social.reportsSupervisor',
  /** Managing corporations through `social`'s internal API (ADR 0023 › Social — management). */
  socialCorporationWrite: 'social.corporationWrite',
  /** Managing political entities, likewise. */
  socialPoliticsWrite: 'social.politicsWrite',
  /**
   * Telling a player something live through `social`'s internal API, likewise: the decision on
   * the name of a place they discovered (ADR 0032).
   */
  socialNotify: 'social.notify',
  /** Adding an entry to a player's activity history, likewise (ADR 0032). */
  socialPlayerWrite: 'social.playerWrite',
  /** `economie`'s dashboard (its Admin API, ADR 0023 › Economie). */
  economieDashboard: 'economie.dashboard',
  /** Wallets of players, NPCs and corporations (its Interne API, as `svc-admin`). */
  economieWalletRead: 'economie.walletRead',
  /** Political treasuries and their settings, likewise. */
  economiePoliticsRead: 'economie.politicsRead',
  /** A political entity's tax rates, minting policy and tax assessments, likewise. */
  economiePoliticsManage: 'economie.politicsManage',
  /** A corporation's economic settings (internal tax, donations, fiscal home), likewise. */
  economieCorporationRead: 'economie.corporationRead',
  /** Changing them, likewise. */
  economieCorporationManage: 'economie.corporationManage',
  /** Crediting a player's, an NPC's or a corporation's wallet, likewise. */
  economieWalletCredit: 'economie.walletCredit',
  /** Debiting one, likewise. */
  economieWalletDebit: 'economie.walletDebit',
  /** Issuing money into a political treasury, likewise. */
  economieMoneyIssue: 'economie.moneyIssue',
  /** `universesimulator`'s views: dashboard, network, stocks, orders, prices (ADR 0025). */
  simulationView: 'simulation.view',
  /** Pausing, resuming or ticking the simulation, cancelling an order (its Admin writes). */
  simulationManage: 'simulation.manage',
  /** Who the NPCs are and what they do now: the narration's as well. */
  npcSee: 'npc.see',
  /** The `npc` service's views: roster, an NPC's routine, tasks, logs and events (ADR 0031). */
  npcView: 'npc.view',
  /**
   * Interventions on an NPC in game (ADR 0033): silence, move, stop, kick, quarantine, ban, its
   * memory read, a game master's dialogue; the gateway bounds each by role (a moderator's
   * silence lasts 1 h at most, a ban is an admin's).
   */
  npcModerate: 'npc.moderate',
  /**
   * Its Admin writes: switch, names, deletion, gateway tokens. How the NPCs live is changed in
   * their client's studio (ADR 0033), not in the panel.
   */
  npcManage: 'npc.manage',
  /** `mission`'s catalogue and a mission's page (its Interne API, as `svc-admin`). */
  missionRead: 'mission.read',
  /** Cancelling a mission that is not the simulation's, likewise (ADR 0028). */
  missionWrite: 'mission.write',
  /** Trying again to pay a reward earned and not paid, likewise. */
  missionSettle: 'mission.settle',
  /** `market`: what is offered, asked and traded (its Interne API, as `svc-admin`). */
  marketRead: 'market.read',
  /** Trying again to settle a trade whose goods or money did not follow, likewise. */
  marketSettle: 'market.settle',
  /** `law`'s views, and writing laws on trial: the narrators (its Admin API, ADR 0034). */
  lawWrite: 'law.write',
  /** Putting a law in force, changing one that is, pardons and authorizations: the narration's leads. */
  lawEnforce: 'law.enforce',
  /** `inventory`'s POIs, named on a mission's objectives (its Interne API, as `svc-admin`). */
  inventoryRead: 'inventory.read',
  /** Editing any POI, likewise: a discoverer's own, renamed with the approved name (ADR 0032). */
  inventoryPoiManage: 'inventory.poiManage',
  /** What the villages live through (`universesimulator`'s events, its ADR 0027). */
  eventsView: 'events.view',
  /** Planning one, or calling it off; the simulator decides which kinds, by role (its ADR 0028). */
  eventsPlan: 'events.plan',
  /** Calling a wall of dust on a village, or making it vanish. */
  weatherDustWall: 'weather.dustWall',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

/**
 * Roles granting each permission (realm roles, or client roles of the panel's client).
 *
 * **Interim, while the panel is in test** (maintainer, 2026-10-08): the draft matrix of ADR 0023
 * with its undecided cells (🟡) allowed. Only the `persistence:*` roles open persistence: the
 * moderation roles (`moderator`, `admin`, `supervisor`) add nothing to it.
 */
export const PERMISSION_ROLES: Record<Permission, readonly string[]> = {
  [Permission.persistenceRead]: ['persistence:read', 'persistence:write', 'persistence:delete'],
  [Permission.persistenceCheck]: ['persistence:read', 'persistence:write', 'persistence:delete'],
  [Permission.persistenceWrite]: ['persistence:write', 'persistence:delete'],
  [Permission.persistenceDelete]: ['persistence:write', 'persistence:delete'],
  // Mirror of `social`'s own roles (`moderator` < `admin` < `supervisor`), which `social` checks
  // itself on every call (ADR 0024): these only decide what the SPA shows.
  [Permission.socialModerate]: ['moderator', 'admin', 'supervisor'],
  [Permission.socialSanctionSevere]: ['admin', 'supervisor'],
  [Permission.socialReputation]: ['admin', 'supervisor'],
  // The panel's own rule, stricter than `social` (which lets any moderator act at any level):
  // a report is handled at its escalation level (ADR 0024 › Update 2026-10-08).
  [Permission.socialReportsAdmin]: ['admin', 'supervisor'],
  [Permission.socialReportsSupervisor]: ['supervisor'],
  // The capability roles of `social`'s README (› Interne), held by the person as client roles
  // on `dyingstar-admin`; the panel then calls as `svc-admin` (ADR 0023 › Social — management).
  [Permission.socialCorporationWrite]: ['social:corporation:write'],
  [Permission.socialPoliticsWrite]: ['social:politics:write'],
  // A place name's decision told to its discoverer (ADR 0032): `social`'s README has no row for
  // `POST /api/internal/players/:id/notifications` yet; its code asks `social:notify:write`
  // (`middleware/auth.ts` › `SERVICE_ROLES.notifyWrite`). Their activity history is the README's
  // `POST /api/internal/players/:playerId/activity`, `social:player:write`.
  [Permission.socialNotify]: ['social:notify:write'],
  [Permission.socialPlayerWrite]: ['social:player:write'],
  // `economie`, same rule (ADR 0023 › Economie): its Admin API checks the moderation roles; its
  // Interne API is opened by the capability roles of its README held by the person.
  [Permission.economieDashboard]: ['moderator', 'admin', 'supervisor'],
  [Permission.economieWalletRead]: ['economie:wallet:read'],
  // Changing a setting needs to read it first: `:manage` opens the matching reads too.
  [Permission.economiePoliticsRead]: ['economie:politics:read', 'economie:politics:manage'],
  [Permission.economiePoliticsManage]: ['economie:politics:manage'],
  [Permission.economieCorporationRead]: [
    'economie:corporation:read',
    'economie:corporation:manage',
  ],
  [Permission.economieCorporationManage]: ['economie:corporation:manage'],
  // Money movements (step O.3); a political treasury's are `economie:politics:manage`'s.
  [Permission.economieWalletCredit]: ['economie:wallet:credit'],
  [Permission.economieWalletDebit]: ['economie:wallet:debit'],
  [Permission.economieMoneyIssue]: ['economie:money:issue'],
  // Mirror of `universesimulator`'s Admin API (ADR 0025): its reads need a moderation or narration role, its
  // writes `admin` or `supervisor` (`src/auth/mod.rs` › `MODERATION`, `require_admin`); it checks
  // them itself on the person's token.
  [Permission.simulationView]: ['narrator', 'narration_lead', 'moderator', 'admin', 'supervisor'],
  [Permission.simulationManage]: ['admin', 'supervisor'],
  // Mirror of the `npc` service's Admin API (ADR 0031), same model as universesimulator's
  // (`src/auth/mod.rs` › `MODERATION`, `Caller::require_admin`), checked on the person's token.
  [Permission.npcSee]: ['narrator', 'narration_lead', 'moderator', 'admin', 'supervisor'],
  [Permission.npcView]: ['moderator', 'admin', 'supervisor'],
  [Permission.npcModerate]: ['moderator', 'admin', 'supervisor'],
  [Permission.npcManage]: ['admin', 'supervisor'],
  // `mission`, same rule (ADR 0023 › Mission): its README has no Admin section; its Interne API
  // is opened by the capability role of its README held by the person.
  // Cancelling needs the page: `mission:write` opens the reads too (ADR 0028).
  [Permission.missionRead]: ['mission:read', 'mission:write'],
  [Permission.missionWrite]: ['mission:write'],
  [Permission.missionSettle]: ['mission:complete'],
  [Permission.marketRead]: ['market:read', 'market:settle'],
  [Permission.marketSettle]: ['market:settle'],
  // Mirror of `law`'s Admin API (`src/middleware/auth.ts` › `requireNarration`, `requireLead`),
  // which checks them itself on the person's token (ADR 0034).
  [Permission.lawWrite]: ['narrator', 'narration_lead', 'admin', 'supervisor'],
  [Permission.lawEnforce]: ['narration_lead', 'admin', 'supervisor'],
  // `inventory`, same rule (ADR 0023 › Inventory, ADR 0026).
  [Permission.inventoryRead]: ['inventory:read'],
  // Its README's `PATCH /api/internal/pois/:poiId` (ADR 0032).
  [Permission.inventoryPoiManage]: ['inventory:poi:manage'],
  // Mirror of `universesimulator`'s `events_layer` and `may_narrate` (`src/auth/mod.rs`): the narration
  // teams make its events, and only read the rest.
  [Permission.eventsView]: ['narrator', 'narration_lead', 'moderator', 'admin', 'supervisor'],
  [Permission.eventsPlan]: ['narrator', 'narration_lead', 'admin', 'supervisor'],
  // The panel's own rule (maintainer, 2026-12-29): a wall is an object of the game, which who writes
  // to persistence could already make; the narration teams and admins have this one alone.
  [Permission.weatherDustWall]: [
    'narrator',
    'narration_lead',
    'admin',
    'supervisor',
    'persistence:write',
    'persistence:delete',
  ],
};

/** Permission needed to change the status of, or escalate, a report at each escalation level. */
export const REPORT_LEVEL_PERMISSION: Record<'moderator' | 'admin' | 'supervisor', Permission> = {
  moderator: Permission.socialModerate,
  admin: Permission.socialReportsAdmin,
  supervisor: Permission.socialReportsSupervisor,
};

/** Whose wallet: `economie` keeps players, NPCs, corporations and political entities apart. */
export type WalletHolder = 'players' | 'npcs' | 'corporations' | 'politics';

/**
 * Permission to credit or debit a holder's wallet (step O.3): `economie`'s README asks
 * `economie:wallet:credit` / `:debit`, and `economie:politics:manage` for a political treasury.
 */
export const movementPermission = (
  holder: WalletHolder,
  direction: 'credit' | 'debit',
): Permission =>
  holder === 'politics'
    ? Permission.economiePoliticsManage
    : direction === 'credit'
      ? Permission.economieWalletCredit
      : Permission.economieWalletDebit;

export const ALL_PERMISSIONS = Object.values(Permission);

/** Permissions held through `roles`; none means the panel stays closed. */
export const permissionsOf = (roles: readonly string[]): Permission[] =>
  ALL_PERMISSIONS.filter((permission) =>
    PERMISSION_ROLES[permission].some((role) => roles.includes(role)),
  );
