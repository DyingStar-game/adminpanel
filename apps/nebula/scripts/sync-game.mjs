/**
 * Brings back what Nebula takes from the game's own files. One command when the game changed:
 *
 *   pnpm game:sync           reads ../DyingStar, says what changed, writes it
 *   pnpm game:check          only says it, and fails when something changed
 *   pnpm game:sync <folder>  reads the game elsewhere
 *
 * The crowd's places and streets take Godot, given as GODOT_BIN, when the game changed them.
 *
 * Something else to take from the game is one more step here.
 */
await import('./building-kit.mjs');
await import('./rocks.mjs');
await import('./map-colors.mjs');
await import('./motions.mjs');
await import('./crowd.mjs');
await import('./mine.mjs');
await import('./dust-wall.mjs');
await import('./vehicles.mjs');
