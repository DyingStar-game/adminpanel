import type { JournalEntry } from '@dyingstar-admin/schemas';
import type { NebulaKey } from '~/i18n';
import type { Selection } from '~/stores/view';

type ActionName = NebulaKey extends infer K
  ? K extends `journal.actions.${infer Name}`
    ? Name
    : never
  : never;

/**
 * The words for each change the panel can make, by section and route: `journal.test.ts` refuses
 * one the server has and this list has not.
 */
export const ACTION_NAMES: Record<string, ActionName> = {
  'items POST /': 'itemCreate',
  'items POST /:uuid/duplicate': 'itemDuplicate',
  'items PUT /:uuid': 'itemEdit',
  'items DELETE /:uuid': 'itemDelete',
  'exploration POST /discoveries/:uuid/approve': 'nameApprove',
  'exploration POST /discoveries/:uuid/refuse': 'nameRefuse',
  'social POST /reports/actions': 'reportsHandle',
  'social PATCH /reports/:id': 'reportHandle',
  'social POST /reports/:id/escalate': 'reportEscalate',
  'social POST /corporations': 'corporationCreate',
  'social PATCH /corporations/:corporationId': 'corporationEdit',
  'social DELETE /corporations/:corporationId': 'corporationDelete',
  'social POST /corporations/:corporationId/transfer': 'corporationTransfer',
  'social PATCH /corporations/:corporationId/members/:playerId': 'memberEdit',
  'social DELETE /corporations/:corporationId/members/:playerId': 'memberRemove',
  'social POST /politics': 'powerCreate',
  'social PATCH /politics/:entityId': 'powerEdit',
  'social DELETE /politics/:entityId': 'powerDelete',
  'social PUT /politics/:entityId/parent': 'powerAttach',
  'social POST /politics/:entityId/transfer': 'powerTransfer',
  'social POST /players/:playerId/sanctions': 'sanction',
  'social POST /players/:playerId/message': 'message',
  'social POST /announcements': 'announce',
  'npc POST /speech-blocklist': 'wordForbid',
  'npc DELETE /speech-blocklist/:id': 'wordAllow',
  'social DELETE /sanctions/:id': 'sanctionLift',
  'social POST /players/:playerId/reputation': 'reputation',
  'economie POST /wallets/:holder/:id/:direction': 'money',
  'economie POST /politics/:id/mint': 'mint',
  'economie PUT /politics/:id/settings': 'taxRates',
  'economie POST /politics/:id/taxes/assess': 'taxAssess',
  'economie PUT /corporations/:id/settings': 'corporationMoney',
  'economie PUT /corporations/:id/affiliation': 'corporationHome',
  'simulation POST /simulation/tick': 'tick',
  'simulation POST /simulation/pause': 'pause',
  'simulation POST /simulation/resume': 'resume',
  'simulation POST /orders/:id/cancel': 'orderCancel',
  'simulation PUT /villages/:id': 'villageEdit',
  'simulation PUT /villages/:id/settings': 'villageTune',
  'simulation PUT /villages/:id/posts/:post': 'postName',
  'simulation PUT /village-policies': 'threshold',
  'simulation PUT /village-policies/many': 'thresholdMany',
  'events POST /missions': 'missionWrite',
  'events POST /missions/issuers/:id/funds': 'missionFund',
  'events DELETE /missions/:id': 'missionWithdraw',
  'simulation DELETE /village-policies/:village/:resource': 'thresholdRemove',
  'simulation PUT /warehouse-capacities': 'capacity',
  'simulation DELETE /warehouse-capacities/:warehouse/:resource': 'capacityRemove',
  'simulation POST /flows': 'flowCreate',
  'simulation PUT /flows/:id': 'flowEdit',
  'simulation DELETE /flows/:id': 'flowRemove',
  'simulation PUT /travel-routes': 'route',
  'simulation DELETE /travel-routes/:id': 'routeRemove',
  'simulation PUT /mineral-sources': 'mine',
  'simulation POST /import': 'worldImport',
  'events POST /': 'eventPlan',
  'events DELETE /:id': 'eventCancel',
  'events POST /dust-walls': 'wallCall',
  'events POST /machines/:id/break': 'machineBreak',
  'events POST /players/:id/move': 'playerMove',
  'events POST /runs': 'scenarioPlay',
  'events DELETE /runs/:id': 'scenarioStop',
  'events POST /scenarios': 'scenarioCreate',
  'events PUT /scenarios/:id': 'scenarioEdit',
  'events DELETE /scenarios/:id': 'scenarioDelete',
  'weather DELETE /:uuid/dust-walls/:wall': 'wallRemove',
  'npc PUT /settings': 'npcSwitch',
  'npc PATCH /npcs/:id': 'npcEdit',
  'npc DELETE /npcs/:id': 'npcDelete',
  'npc POST /npcs/bulk-delete': 'npcsDelete',
  'npc POST /npcs/:id/reset-credentials': 'npcAccess',
  'npc POST /npcs/:id/quiet': 'npcQuiet',
  'npc DELETE /npcs/:id/quiet': 'npcUnquiet',
  'npc POST /npcs/:id/move': 'npcMove',
  'npc POST /npcs/:id/stop': 'npcStop',
  'npc POST /npcs/:id/kick': 'npcKick',
  'npc POST /npcs/:id/quarantine': 'npcQuarantine',
  'npc DELETE /npcs/:id/quarantine': 'npcUnquarantine',
  'npc POST /npcs/:id/ban': 'npcBan',
  'npc DELETE /npcs/:id/ban': 'npcUnban',
  'npc POST /npcs/:id/remote/forget': 'npcForget',
  'npc POST /npcs/:id/remote/dialogue': 'npcSpeak',
  'npc POST /remote-npcs/dialogue': 'npcsSpeak',
  'npc POST /gateway-tokens': 'tokenCreate',
  'npc PATCH /gateway-tokens/:id': 'tokenEdit',
  'npc POST /gateway-tokens/:id/rotate': 'tokenRotate',
  'npc DELETE /gateway-tokens/:id': 'tokenDelete',
  'law POST /zones': 'zoneCreate',
  'law PATCH /zones/:id': 'zoneEdit',
  'law DELETE /zones/:id': 'zoneDelete',
  'law POST /laws': 'lawCreate',
  'law PATCH /laws/:id': 'lawEdit',
  'law POST /laws/:id/repeal': 'lawRepeal',
  'law POST /offences/:id/pardon': 'pardon',
  'law POST /authorizations': 'permit',
  'law POST /authorizations/:id/revoke': 'permitRevoke',
  'mission POST /missions/:id/cancel': 'missionCancel',
  'mission POST /missions/:id/settle': 'missionPay',
  'market POST /trades/:id/settle': 'tradeSettle',
  'simulation POST /orders': 'orderCreate',
};

export const actionKey = ({ section, action }: JournalEntry): NebulaKey | null => {
  const name = ACTION_NAMES[`${section} ${action}`];
  return name ? `journal.actions.${name}` : null;
};

/** What a line is about, when the map has a sheet for it. */
export function subjectOfEntry({ section, action, target }: JournalEntry): Selection | null {
  if (!target) return null;
  if (section === 'simulation' && action.includes('/orders/:id'))
    return { kind: 'order', id: target };
  if (section === 'law' && action.includes('/laws/:id')) return { kind: 'law', id: target };
  if (section === 'law' && action.includes('/zones/:id')) return { kind: 'zone', id: target };
  if (section === 'items') return { kind: 'object', id: target };
  if (section === 'npc' && /\/npcs\/:id/.test(action)) return { kind: 'npc', id: target };
  if (section === 'social' && /\/players\/:playerId/.test(action))
    return { kind: 'player', id: target };
  if (section === 'social' && /\/politics\/:entityId/.test(action))
    return { kind: 'power', id: target };
  if (/\/corporations\/:/.test(action)) return { kind: 'corporation', id: target };
  if (section === 'economie' && /\/politics\/:/.test(action)) return { kind: 'power', id: target };
  if (
    (section === 'simulation' && /\/villages\/:id/.test(action)) ||
    /^POST \/(runs)?$/.test(action)
  )
    return section === 'simulation' || section === 'events'
      ? { kind: 'village', id: target }
      : null;
  return null;
}
