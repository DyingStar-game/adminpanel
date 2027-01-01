/** The services with a pinned contract. */
const SERVICES = [
  'social',
  'economie',
  'universesimulator',
  'npc',
  'mission',
  'inventory',
  'law',
  'market',
] as const;

/** Routes the panel already calls that no published contract has yet: remove once pinned. */
const UNPINNED: Partial<Record<(typeof SERVICES)[number], string[]>> = {
  universesimulator: [
    '/api/admin/game-map',
    '/api/admin/players/{id}/move',
    '/api/admin/machines',
    '/api/admin/machines/{id}/break',
  ],
};

/** Each service's routes. The yaml is read line by line: one of them is not valid YAML. */
export function routesOf(read: (service: string) => string): Record<string, string[]> {
  return Object.fromEntries(
    SERVICES.map((service) => {
      const pinned = [...read(service).matchAll(/^ {2}(\/[^\s:]*):\s*$/gm)].map((m) => m[1] ?? '');
      return [service, [...new Set([...pinned, ...(UNPINNED[service] ?? [])])].sort()];
    }),
  );
}
