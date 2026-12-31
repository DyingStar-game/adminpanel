import { PGlite } from '@electric-sql/pglite';
import { migrate, type Database, type Queries } from '../storage/database';

/** A real Postgres in the process, with the panel's tables. */
export async function testDatabase(): Promise<Database> {
  const db = await PGlite.create();
  const on = (client: Pick<PGlite, 'query'>): Queries => ({
    query: async <Row>(text: string, params: unknown[] = []) =>
      (await client.query<Row>(text, params)).rows,
  });
  const database: Database = {
    ...on(db),
    transaction: <T>(run: (tx: Queries) => Promise<T>) =>
      db.transaction((tx) => run(on(tx as unknown as PGlite))) as Promise<T>,
    close: () => db.close(),
  };
  await migrate(database);
  return database;
}
