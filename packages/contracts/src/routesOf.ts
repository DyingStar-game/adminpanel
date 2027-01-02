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

/** The paths of an OpenAPI, read line by line: one of the services' is not valid YAML. */
export const pathsIn = (yaml: string) =>
  [...yaml.matchAll(/^ {2}(\/[^\s:]*):\s*$/gm)].map((m) => m[1] ?? '');

/** Each service's routes. */
export function routesOf(read: (service: string) => string): Record<string, string[]> {
  return Object.fromEntries(
    SERVICES.map((service) => {
      return [
        service,
        [...new Set([...pathsIn(read(service)), ...(UNPINNED[service] ?? [])])].sort(),
      ];
    }),
  );
}
