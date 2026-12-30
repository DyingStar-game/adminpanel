import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { matchedRoutes } from 'hono/route';
import { JOURNAL_SECTIONS, type JournalSection } from '@dyingstar-admin/schemas';
import type { Journal } from '../services/journal';
import type { Session, SessionContext } from '../auth/auth';

/** One line of the BFF's record of writes sent to a game service. */
export interface AuditEntry {
  audit: 'service-write';
  at: string;
  service: string;
  /** The signed-in person (`preferred_username`, Keycloak id); null without authentication. */
  user: string | null;
  userId: string | null;
  method: string;
  /** The panel's route, which names the action and its target. */
  path: string;
  /** The answer: what the service did, or why it was refused. */
  status: number;
}

/**
 * Records every write a person sends to a game service, as one JSON line on stdout (ADR 0023 ›
 * Calling the services): calls made as `svc-admin` carry no identity, so the service cannot tell
 * who acted, and this record is the only one. Bodies are left out (moderation data is personal,
 * ADR 0024); the path gives the action and its target. The journal, which the staff reads, keeps
 * the reason too.
 */
export const auditWrites = (
  service: string,
  write: (entry: AuditEntry) => void = logEntry,
  journal?: Journal,
) =>
  createMiddleware<SessionContext>(async (c, next) => {
    await next();
    if (!changesSomething(c)) return;
    const session = c.var.session as Session | undefined;
    write({
      audit: 'service-write',
      at: new Date().toISOString(),
      service,
      user: session?.user.username ?? null,
      userId: session?.user.id ?? null,
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
    });
    const line = await journalLine(c);
    // Not waited for: an action is not held by its record.
    if (line) void journal?.add({ ...line, user: session?.user.username ?? null });
  });

/** What is sent to be read, checked or worked out: nothing changes. */
const ONLY_ASKS = /\/(check|exists|preview|review|test|forecast)$/;

/** Where a request says what it is about, when its path does not. */
const TARGETS = ['playerId', 'targetPlayerId', 'villageId', 'npcId', 'corporationId', 'entityId'];
const REASON_MAX = 300;

/** The action without its values: `POST /reports/:id/escalate`. */
export const actionOf = (method: string, route: string) =>
  `${method} ${route.replace(/^\/api\/[^/]+/, '') || '/'}`;

/** What a write is about: its section, its route, and the thing its path or its body names. */
export async function aboutWrite(c: Context) {
  const section = c.req.path.split('/')[2] ?? '';
  const route = matchedRoutes(c).findLast((r) => r.method === c.req.method);
  if (!(section in JOURNAL_SECTIONS) || !route) return null;
  // Read once by hono, and kept for the route.
  const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (...keys: string[]) =>
    keys.map((k) => body?.[k]).find((v): v is string => typeof v === 'string' && v !== '') ?? null;
  // The first value of the path: the thing, before what of it.
  const names = [...route.path.matchAll(/:(\w+)/g)].map((m) => m[1] ?? '');
  const parts = c.req.path.split('/');
  const at = route.path.split('/').findIndex((part) => part.startsWith(':'));
  return {
    section: section as JournalSection,
    action: actionOf(c.req.method, route.path),
    target: (names.length > 0 ? parts[at] : text(...TARGETS)) ?? null,
    text,
  };
}

/** Whether a request changes something, by its method and its address. */
export const changesSomething = ({ req }: Context) =>
  req.method !== 'GET' &&
  req.method !== 'HEAD' &&
  !(req.method === 'POST' && ONLY_ASKS.test(req.path));

async function journalLine(c: Context) {
  const about = await aboutWrite(c);
  if (!about) return null;
  const { text, ...line } = about;
  return {
    ...line,
    name: text('name', 'title')?.slice(0, REASON_MAX) ?? null,
    reason: text('reason', 'note', 'message', 'phrase')?.slice(0, REASON_MAX) ?? null,
    status: c.res.status,
  };
}

const logEntry = (entry: AuditEntry) => console.info(JSON.stringify(entry));
