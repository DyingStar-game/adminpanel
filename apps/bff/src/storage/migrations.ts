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
  {
    name: '0002_team',
    statements: [
      // Of the moment only: not worth writing twice, nor copying to the standby.
      `CREATE UNLOGGED TABLE presence (
        username text PRIMARY KEY,
        name text,
        look text,
        seen_at timestamptz NOT NULL
      )`,
      `CREATE TABLE notes (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        body_id text NOT NULL,
        lat double precision NOT NULL,
        lon double precision NOT NULL,
        text text NOT NULL,
        username text NOT NULL,
        name text,
        at timestamptz NOT NULL
      )`,
      'CREATE INDEX notes_body ON notes (body_id, id)',
    ],
  },
];
