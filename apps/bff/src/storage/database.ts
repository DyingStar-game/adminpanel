import postgres from 'postgres';
import { ErrorCode } from '@dyingstar-admin/schemas';
import { ApiError } from '../lib/errors';
import { MIGRATIONS } from './migrations';

export interface Queries {
  query<Row>(text: string, params?: unknown[]): Promise<Row[]>;
}

/** The panel's own database (ADR 0036), shared by its pods; PGlite in tests. */
export interface Database extends Queries {
  /** Everything `run` does is kept, or nothing is. */
  transaction<T>(run: (tx: Queries) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const CONNECTIONS = 10;
/** Classes of SQLSTATE that pass by themselves: connection, resources, shutdown or failover. */
const PASSING = /^(08|53|57P|25006)/;

const isPassing = (error: unknown) => {
  if (!(error instanceof Error)) return false;
  const { code } = error as Error & { code?: unknown };
  if (typeof code !== 'string') return false;
  return error instanceof postgres.PostgresError ? PASSING.test(code) : true;
};

/** A database that cannot answer now is said as such: nobody is signed out for it. */
const orUnavailable = (error: unknown): never => {
  if (error instanceof ApiError || !isPassing(error)) throw error;
  console.error('Database unavailable:', error);
  throw new ApiError(503, ErrorCode.upstreamUnreachable, "The panel's database does not answer");
};

export function createPostgres(url: string): Database {
  const sql = postgres(url, {
    max: CONNECTIONS,
    connect_timeout: 5,
    idle_timeout: 60,
    // Followed after a failover: a connection never outlives the address it was opened to.
    max_lifetime: 30 * 60,
    onnotice: () => undefined,
    connection: { application_name: 'dyingstar-admin', statement_timeout: 15_000 },
  });
  const on = (client: postgres.Sql | postgres.TransactionSql): Queries => ({
    query: async <Row>(text: string, params: unknown[] = []) =>
      [...(await client.unsafe(text, params as postgres.ParameterOrJSON<never>[]))] as Row[],
  });
  return {
    query: (text, params) => on(sql).query<never>(text, params).catch(orUnavailable),
    transaction: <T>(run: (tx: Queries) => Promise<T>) =>
      (sql.begin((tx) => run(on(tx))) as Promise<T>).catch(orUnavailable),
    close: () => sql.end({ timeout: 5 }),
  };
}

/** Any number: the lock of the migrations, so pods starting together do them once. */
const MIGRATION_LOCK = 36_0036;

/**
 * Brings the database up to date. Pods of the version before go on using it meanwhile: a
 * migration only adds; what is no longer used is removed in a later version.
 */
export async function migrate(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1::bigint)', [String(MIGRATION_LOCK)]);
    await tx.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
    const done = await tx.query<{ name: string }>('SELECT name FROM schema_migrations');
    for (const { name, statements } of MIGRATIONS) {
      if (done.some((d) => d.name === name)) continue;
      for (const statement of statements) await tx.query(statement);
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    }
  });
}
