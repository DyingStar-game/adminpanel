/** In order; never change one that was released, add another. */
export const MIGRATIONS: { name: string; statements: string[] }[] = [
  {
    name: '0001_kept_and_journal',
    statements: [
      `CREATE TABLE kept (
        kind text NOT NULL,
        key text NOT NULL,
        value text NOT NULL,
        expires_at timestamptz NOT NULL,
        PRIMARY KEY (kind, key)
      )`,
      'CREATE INDEX kept_expires_at ON kept (expires_at)',
      `CREATE TABLE journal (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        at timestamptz NOT NULL,
        section text NOT NULL,
        username text,
        action text NOT NULL,
        target text,
        name text,
        reason text,
        status integer NOT NULL
      )`,
      'CREATE INDEX journal_at ON journal (at)',
      'CREATE INDEX journal_section ON journal (section, id)',
      'CREATE INDEX journal_username ON journal (username, id)',
      'CREATE INDEX journal_target ON journal (target, id)',
    ],
  },
];
